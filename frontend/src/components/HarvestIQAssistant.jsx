
import { useEffect, useRef, useState } from "react";
import "./HarvestIQAssistant.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function HarvestIQAssistant({ tokenKey, role = "user" }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages, loading, isOpen]);

  function createValidRequestHistory(previousMessages, question) {
    // A failed request leaves its user message in the UI.
    // Remove that unanswered message before creating the next request.
    const history = [...previousMessages];

    if (
      history.length > 0 &&
      history[history.length - 1]?.role === "user"
    ) {
      history.pop();
    }

    // Keep only complete, correctly ordered conversation pairs.
    const validHistory = [];

    for (
      let index = 0;
      index + 1 < history.length;
      index += 2
    ) {
      const userMessage = history[index];
      const assistantMessage = history[index + 1];

      if (
        !userMessage ||
        !assistantMessage ||
        userMessage.role !== "user" ||
        assistantMessage.role !== "assistant" ||
        typeof userMessage.content !== "string" ||
        typeof assistantMessage.content !== "string" ||
        !userMessage.content.trim() ||
        !assistantMessage.content.trim() ||
        userMessage.content.length > 1500 ||
        assistantMessage.content.length > 6000
      ) {
        continue;
      }

      validHistory.push({
        role: "user",
        content: userMessage.content.trim()
      });

      validHistory.push({
        role: "assistant",
        content: assistantMessage.content.trim()
      });
    }

    // Keep the most recent complete conversation pairs.
    const recentMessages = validHistory.slice(-8);

    // Add the current user question.
    recentMessages.push({
      role: "user",
      content: question
    });

    return recentMessages;
  }

  async function sendMessage(event) {
    event.preventDefault();

    const question = input.trim();

    if (!question || loading) {
      return;
    }

    if (question.length > 1500) {
      setError(
        "Please keep your message under 1500 characters."
      );
      return;
    }

    const token = localStorage.getItem(tokenKey);

    if (!token) {
      setError(
        "Your session has expired. Please log in again."
      );
      return;
    }

    const updatedMessages = [
      ...messages,
      {
        role: "user",
        content: question
      }
    ];

    const requestMessages = createValidRequestHistory(
      messages,
      question
    );

    setMessages(updatedMessages);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/api/ai-assistant`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            messages: requestMessages
          })
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(
          typeof data.message === "string" &&
          data.message.trim()
            ? data.message
            : "Unable to contact the assistant."
        );
      }

      const answer =
        typeof data.answer === "string"
          ? data.answer.trim()
          : "";

      if (!answer) {
        throw new Error(
          "The assistant returned an empty response. Please try again."
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: answer
        }
      ]);

    } catch (err) {
      setError(
        err.message ||
        "Something went wrong. Please try again."
      );

    } finally {
      setLoading(false);
    }
  }

  function clearChat() {
    if (loading) {
      return;
    }

    setMessages([]);
    setError("");
  }

  return (
    <div className="hiq-assistant">
      {isOpen && (
        <section
          className="hiq-chat-window"
          aria-label="HarvestIQ AI Assistant"
        >
          <header className="hiq-chat-header">
            <div className="hiq-chat-brand">
              <div className="hiq-chat-avatar">🌱</div>

              <div>
                <strong>HarvestIQ Assistant</strong>
                <span>AI Support · {role}</span>
              </div>
            </div>

            <div className="hiq-chat-actions">
              <button
                type="button"
                onClick={clearChat}
                disabled={loading}
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                ↻
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close chat"
                aria-label="Close chat"
              >
                ×
              </button>
            </div>
          </header>

          <div className="hiq-chat-messages">
            {messages.length === 0 && (
              <div className="hiq-chat-welcome">
                <div className="hiq-welcome-icon">🌾</div>

                <h3>Hello! Welcome to HarvestIQ.</h3>

                <p>
                  I'm your AI assistant. Ask me about services,
                  bookings, your portal or troubleshooting.
                </p>

                <div className="hiq-suggestions">
                  {[
                    "What services does HarvestIQ offer?",
                    "How do I create a booking?",
                    "How can I contact support?"
                  ].map((suggestion) => (
                    <button
                      type="button"
                      key={suggestion}
                      onClick={() => setInput(suggestion)}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`hiq-message ${
                  message.role === "user"
                    ? "hiq-user-message"
                    : "hiq-ai-message"
                }`}
              >
                {message.role === "assistant" && (
                  <span className="hiq-message-avatar">
                    🌱
                  </span>
                )}

                <div className="hiq-message-content">
                  {message.content}
                </div>
              </div>
            ))}

            {loading && (
              <div className="hiq-typing">
                <span />
                <span />
                <span />
                <small>HarvestIQ is thinking...</small>
              </div>
            )}

            {error && (
              <div
                className="hiq-chat-error"
                role="alert"
              >
                {error}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <form
            className="hiq-chat-input"
            onSubmit={sendMessage}
          >
            <input
              type="text"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setError("");
              }}
              placeholder="Ask HarvestIQ anything..."
              maxLength={1500}
              disabled={loading}
              aria-label="Type your message"
            />

            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              ➤
            </button>
          </form>

          <footer className="hiq-chat-footer">
            AI responses may be inaccurate. For account-specific
            issues, use Support Tickets.
          </footer>
        </section>
      )}

      <button
        type="button"
        className="hiq-chat-toggle"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-label={
          isOpen ? "Close assistant" : "Open assistant"
        }
        title="HarvestIQ AI Assistant"
      >
        {isOpen ? "×" : "💬"}
      </button>
    </div>
  );
}

export default HarvestIQAssistant;
