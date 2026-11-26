
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { AccessToken } from "livekit-server-sdk";

// Initialize Firebase Admin securely
function getFirebaseAdmin() {
  if (getApps().length > 0) {
    return getApps()[0];
  }

  const encodedCredentials =
    process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;

  if (!encodedCredentials) {
    throw new Error("Firebase Admin credentials are missing");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(encodedCredentials, "base64").toString("utf8")
  );

  return initializeApp({
    credential: cert(serviceAccount),
  });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  try {
    const app = getFirebaseAdmin();

    // Verify Firebase authentication
    const authHeader = req.headers.authorization || "";

    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    const idToken = authHeader.split("Bearer ")[1];

    const decodedToken = await getAuth(app).verifyIdToken(idToken);

    const userId = decodedToken.uid;
    const { roomId } = req.body || {};

    if (
      typeof roomId !== "string" ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(roomId)
    ) {
      return res.status(400).json({
        error: "Invalid room ID",
      });
    }

    // Verify that the study room exists and is active
    const roomSnapshot = await getFirestore(app)
      .collection("studyRooms")
      .doc(roomId)
      .get();

    if (!roomSnapshot.exists) {
      return res.status(404).json({
        error: "Study room not found",
      });
    }

    const roomData = roomSnapshot.data();

    if (roomData.isActive !== true) {
      return res.status(403).json({
        error: "This study room is inactive",
      });
    }

    // Verify that the user belongs to this study room
    if (
      !Array.isArray(roomData.members) ||
      !roomData.members.includes(userId)
    ) {
      return res.status(403).json({
        error: "You are not a member of this study room",
      });
    }

    // Verify LiveKit credentials
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const livekitUrl = process.env.LIVEKIT_URL;

    if (!apiKey || !apiSecret || !livekitUrl) {
      throw new Error("LiveKit configuration is incomplete");
    }

    // Generate a camera-only access token
    const token = new AccessToken(apiKey, apiSecret, {
      identity: userId,
      ttl: "1h",
    });

    token.addGrant({
      roomJoin: true,
      room: roomId,
      canSubscribe: true,
      canPublish: true,
      canPublishSources: [1],
      canPublishData: false,
    });

    const participantToken = await token.toJwt();

    return res.status(200).json({
      token: participantToken,
      serverUrl: livekitUrl,
    });

  } catch (error) {
    console.error("LiveKit token error:", error);

    if (error.code === "auth/id-token-expired" ||
        error.code === "auth/argument-error" ||
        error.code === "auth/invalid-id-token") {
      return res.status(401).json({
        error: "Invalid or expired authentication token",
      });
    }

    return res.status(500).json({
      error: "Unable to generate video access token",
    });
  }
}
