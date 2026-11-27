
import { useEffect, useRef, useState } from "react";
import { auth } from "../../../firebase";
import {
  subscribeToRoomMessages,
  sendRoomMessage,
} from "../services/studyRoomChatService";
import "./StudyRoomChat.css";

function StudyRoomChat({ roomId }) {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);

  const currentUser = auth.currentUser;

  // Subscribe to real-time room messages
  useEffect(() => {
    if (!roomId) return;

    setLoading(true);
    setError("");

    const unsubscribe = subscribeToRoomMessages(
      roomId,
      (roomMessages) => {
        setMessages(roomMessages);
        setLoading(false);
      },
      (err) => {
        console.error("Chat loading error:", err);
        setError("Unable to load room messages.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [roomId]);

  // Scroll to the latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // Send a message
  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!message.trim() || sending) return;

    try {
      setSending(true);
      setError("");

      await sendRoomMessage(
        roomId,
        currentUser,
        message
      );

      setMessage("");
    } catch (err) {
      console.error("Message sending error:", err);
      setError(err.message || "Unable to send message.");
    } finally {
      setSending(false);
    }
  };

  // Format message timestamp
  const formatTime = (date) => {
    if (!date) return "Sending...";

    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="study-room-chat">

      <div className="study-chat-header">
        <div>
          <h2>Room Chat</h2>
          <p>Chat with your study partners in real time.</p>
        </div>

        <span className="chat-live-indicator">
          <span className="chat-live-dot"></span>
          Live
        </span>
      </div>

      <div className="study-chat-messages">

        {loading && (
          <p className="chat-placeholder">
            Loading messages...
          </p>
        )}

        {!loading && messages.length === 0 && (
          <div className="chat-empty">
            <span>💬</span>
            <h3>No messages yet</h3>
            <p>Start a conversation with your study partners!</p>
          </div>
        )}

        {messages.map((item) => {
          const isMine =
            item.senderId === currentUser?.uid;

          return (
            <div
              key={item.id}
              className={`chat-message-row ${
                isMine ? "my-message-row" : ""
              }`}
            >
              <div
                className={`chat-message ${
                  isMine ? "my-message" : "other-message"
                }`}
              >
                {!isMine && (
                  <strong className="chat-sender-name">
                    {item.senderName}
                  </strong>
                )}

                <p>{item.text}</p>

                <span className="chat-message-time">
                  {formatTime(item.time)}
                </span>
              </div>
            </div>
          );
        })}

        <div ref={messagesEndRef} />

      </div>

      {error && (
        <p className="study-chat-error">{error}</p>
      )}

      <form
        className="study-chat-input-area"
        onSubmit={handleSendMessage}
      >
        <input
          type="text"
          placeholder="Write a message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={5000}
          disabled={!currentUser || sending}
        />

        <button
          type="submit"
          disabled={!message.trim() || sending || !currentUser}
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>

    </div>
  );
}

export default StudyRoomChat;
