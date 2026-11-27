
import { useEffect, useRef, useState } from "react";
import {
  Room,
  RoomEvent,
  Track,
  createLocalVideoTrack
} from "livekit-client";

import { auth } from "../../../firebase";
import { getStudentDisplayName } from "../services/studyRoomChatService";
import "./VideoCall.css";

function VideoTile({ track, identity, isLocal, displayName }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (!videoRef.current || !track) return;

    const element = videoRef.current;

    track.attach(element);

    return () => {
      track.detach(element);
    };
  }, [track]);

  return (
    <div className="video-tile">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
      />

      <div className="video-tile-label">
        {isLocal ? "You" : displayName || "Student"}
      </div>
    </div>
  );
}

function VideoCall({ roomId }) {
  const roomRef = useRef(null);
  const localTrackRef = useRef(null);

  const [videoTracks, setVideoTracks] = useState([]);
  const [participantNames, setParticipantNames] = useState({});

  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [error, setError] = useState("");

  // Fetch actual names for remote video participants
  useEffect(() => {
    let cancelled = false;

    const remoteIdentities = [
      ...new Set(
        videoTracks
          .filter((item) => !item.isLocal)
          .map((item) => item.identity)
          .filter(Boolean)
      )
    ];

    const missingIdentities = remoteIdentities.filter(
      (identity) => !participantNames[identity]
    );

    if (missingIdentities.length === 0) {
      return;
    }

    const fetchNames = async () => {
      const entries = await Promise.all(
        missingIdentities.map(async (identity) => {
          const name = await getStudentDisplayName(identity);
          return [identity, name];
        })
      );

      if (!cancelled) {
        setParticipantNames((previous) => ({
          ...previous,
          ...Object.fromEntries(entries)
        }));
      }
    };

    fetchNames().catch((err) => {
      console.error("Error fetching video participant names:", err);
    });

    return () => {
      cancelled = true;
    };
  }, [videoTracks, participantNames]);

  const addVideoTrack = (track, identity, isLocal = false) => {
    if (track.kind !== Track.Kind.Video) return;

    setVideoTracks((previous) => {
      const key = track.sid || identity;

      const filtered = previous.filter(
        (item) => item.key !== key
      );

      return [
        ...filtered,
        {
          key,
          track,
          identity,
          isLocal
        }
      ];
    });
  };

  const removeVideoTrack = (track) => {
    setVideoTracks((previous) =>
      previous.filter(
        (item) => item.track !== track
      )
    );
  };

  const startVideoCall = async () => {
    try {
      setConnecting(true);
      setError("");

      const user = auth.currentUser;

      if (!user) {
        throw new Error("Please log in before joining the video call.");
      }

      // Get Firebase authentication token
      const firebaseToken = await user.getIdToken();

      // Request secure LiveKit token from Vercel API
      const response = await fetch("/api/livekit-token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${firebaseToken}`
        },
        body: JSON.stringify({ roomId })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to join video call."
        );
      }

      // Create LiveKit room
      const livekitRoom = new Room({
        adaptiveStream: true,
        dynacast: true
      });

      roomRef.current = livekitRoom;

      // Listen for remote video tracks
      livekitRoom.on(
        RoomEvent.TrackSubscribed,
        (track, publication, participant) => {
          if (track.kind === Track.Kind.Video) {
            addVideoTrack(
              track,
              participant.identity
            );
          }
        }
      );

      livekitRoom.on(
        RoomEvent.TrackUnsubscribed,
        (track) => {
          removeVideoTrack(track);
        }
      );

      livekitRoom.on(RoomEvent.Disconnected, () => {
        setConnected(false);
        setVideoTracks([]);
        setParticipantNames({});
      });

      // Connect to LiveKit
      await livekitRoom.connect(
        data.serverUrl,
        data.token
      );

      // Create and publish ONLY the camera track
      const localVideoTrack = await createLocalVideoTrack();

      localTrackRef.current = localVideoTrack;

      await livekitRoom.localParticipant.publishTrack(
        localVideoTrack
      );

      addVideoTrack(
        localVideoTrack,
        user.uid,
        true
      );

      // Add remote tracks that are already subscribed
      livekitRoom.remoteParticipants.forEach(
        (participant) => {
          participant.trackPublications.forEach(
            (publication) => {
              if (
                publication.kind === Track.Kind.Video &&
                publication.track
              ) {
                addVideoTrack(
                  publication.track,
                  participant.identity
                );
              }
            }
          );
        }
      );

      setCameraOn(true);
      setConnected(true);

    } catch (err) {
      console.error("Video call error:", err);

      setError(
        err.message || "Unable to start video call."
      );

      if (roomRef.current) {
        await roomRef.current.disconnect();
        roomRef.current = null;
      }

      localTrackRef.current = null;
      setVideoTracks([]);
      setParticipantNames({});

    } finally {
      setConnecting(false);
    }
  };

  // Camera on/off
  const toggleCamera = async () => {
    try {
      const track = localTrackRef.current;

      if (!track) return;

      if (cameraOn) {
        await track.mute();
        setCameraOn(false);
      } else {
        await track.unmute();
        setCameraOn(true);
      }

    } catch (err) {
      console.error("Camera toggle error:", err);
      setError("Unable to change camera state.");
    }
  };

  // Leave video call
  const leaveVideoCall = async () => {
    try {
      if (roomRef.current) {
        await roomRef.current.disconnect();
        roomRef.current = null;
      }

      localTrackRef.current = null;

      setVideoTracks([]);
      setParticipantNames({});
      setConnected(false);
      setCameraOn(true);
      setError("");

    } catch (err) {
      console.error("Error leaving video call:", err);
    }
  };

  // Disconnect when component is removed
  useEffect(() => {
    return () => {
      if (roomRef.current) {
        roomRef.current.disconnect();
        roomRef.current = null;
      }
    };
  }, []);

  return (
    <div className="video-call-card">

      <div className="video-call-header">
        <div>
          <h2>Study Room Video Call</h2>
          <p>
            Connect with your study partners through video.
          </p>
        </div>

        <span className={`video-status ${connected ? "connected" : ""}`}>
          {connected ? "Connected" : "Not connected"}
        </span>
      </div>

      {!connected ? (
        <div className="video-start-section">

          <p>
            Start a video call to see your study partners.
          </p>

          <button
            className="video-start-btn"
            onClick={startVideoCall}
            disabled={connecting}
          >
            {connecting ? "Connecting..." : "Start Video Call"}
          </button>

        </div>
      ) : (
        <>
          <div className="video-grid">

            {videoTracks.map((item) => (
              <VideoTile
                key={item.key}
                track={item.track}
                identity={item.identity}
                isLocal={item.isLocal}
                displayName={participantNames[item.identity]}
              />
            ))}

            {videoTracks.length === 0 && (
              <p>Waiting for participants...</p>
            )}

          </div>

          <div className="video-controls">

            <button
              className={cameraOn ? "camera-on" : "camera-off"}
              onClick={toggleCamera}
            >
              {cameraOn ? "Turn Camera Off" : "Turn Camera On"}
            </button>

            <button
              className="video-leave-btn"
              onClick={leaveVideoCall}
            >
              Leave Video Call
            </button>

          </div>
        </>
      )}

      {error && (
        <p className="video-error">
          {error}
        </p>
      )}

    </div>
  );
}

export default VideoCall;
