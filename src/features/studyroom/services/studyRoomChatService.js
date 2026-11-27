
import {
  collection,
  doc,
  getDoc,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../../../firebase";

// Get a student's actual display name
export async function getStudentDisplayName(userId) {
  try {
    const profileRef = doc(db, "chatProfiles", userId);
    const profileSnap = await getDoc(profileRef);

    if (profileSnap.exists()) {
      return profileSnap.data().displayName || "Student";
    }

    return "Student";
  } catch (error) {
    console.error("Error fetching student name:", error);
    return "Student";
  }
}

// Listen for room messages in real time
export function subscribeToRoomMessages(roomId, callback, onError) {
  const messagesRef = collection(
    db,
    "studyRooms",
    roomId,
    "messages"
  );

  const messagesQuery = query(
    messagesRef,
    orderBy("createdAt", "asc")
  );

  return onSnapshot(
    messagesQuery,
    (snapshot) => {
      const messages = snapshot.docs.map((messageDoc) => {
        const data = messageDoc.data();

        return {
          id: messageDoc.id,
          senderId: data.senderId,
          senderName: data.senderName || "Student",
          text: data.text || "",
          createdAt: data.createdAt,
          time: data.createdAt?.toDate
            ? data.createdAt.toDate()
            : null,
        };
      });

      callback(messages);
    },
    (error) => {
      console.error("Room chat subscription error:", error);
      if (onError) onError(error);
    }
  );
}

// Send and save a room message
export async function sendRoomMessage(roomId, currentUser, text) {
  const cleanText = text.trim();

  if (!cleanText) {
    return;
  }

  if (!currentUser?.uid) {
    throw new Error("Please log in to send messages.");
  }

  if (cleanText.length > 5000) {
    throw new Error("Message cannot exceed 5000 characters.");
  }

  const senderName = await getStudentDisplayName(currentUser.uid);

  const messagesRef = collection(
    db,
    "studyRooms",
    roomId,
    "messages"
  );

  await addDoc(messagesRef, {
    senderId: currentUser.uid,
    senderName,
    text: cleanText,
    createdAt: serverTimestamp(),
  });
}
