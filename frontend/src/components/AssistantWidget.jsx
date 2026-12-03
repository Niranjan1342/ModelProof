import React, { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageSquare, X, Send, Loader2, Bot } from 'lucide-react';
import { assistantAPI } from '../services/api';

const STARTER_QUESTIONS = [
  'What does ModelProof do?',
  'What does VERIFIED mean?',
  'Why do we make predictions?',
  'Explain my latest prediction.',
  'How do I register a model?',
];

export default function AssistantWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I am the ModelProof Assistant. Ask me how ModelProof works, what any status or term means, or ask about your latest prediction or integrity check.',
    },
  ]);

  const location = useLocation();
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const sendQuestion = async (questionText) => {
    const trimmed = (questionText || '').trim();
    if (!trimmed || loading) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await assistantAPI.ask(trimmed, location.pathname);
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'assistant',
          text: res?.answer || 'No response was returned by the assistant.',
        },
      ]);
    } catch (err) {
      console.error('Assistant error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          isError: true,
          text: 'The assistant could not reach the backend server right now. Make sure the FastAPI server is running on port 8000 and try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open ModelProof Assistant"
          className="fixed bottom-4 right-4 z-40 inline-flex items-center space-x-2 px-4 py-2.5 rounded-full bg-surface-sidebar hover:bg-primary text-white text-xs font-semibold shadow-elevated border border-slate-700 transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
          <span>ModelProof Assistant</span>
        </button>
      )}

      {/* Compact Chat Panel */}
      {isOpen && (
        <section
          aria-label="ModelProof Assistant"
          className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96 max-h-[80vh] sm:max-h-[520px] z-50 bg-white border border-surface-border rounded-xl shadow-elevated flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-surface-sidebar text-white flex items-center justify-between gap-2 flex-shrink-0">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-bold leading-tight truncate">
                  ModelProof Assistant
                </h2>
                <p className="text-[10px] text-slate-300 truncate">
                  Simple help &amp; read-only result explanations
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close ModelProof Assistant"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-surface-sidebarHover transition-colors flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Message History */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-surface-bg">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line break-words ${
                    msg.role === 'user'
                      ? 'bg-primary text-white'
                      : msg.isError
                      ? 'bg-error-light text-error border border-error-border'
                      : 'bg-white text-text-primary border border-surface-border shadow-card'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-surface-border text-xs text-text-secondary shadow-card">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Starter Questions */}
          <div className="px-3 py-2 bg-surface-subtle border-t border-surface-border flex flex-wrap gap-1.5 flex-shrink-0">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => sendQuestion(q)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-white hover:bg-primary-light text-primary border border-surface-border hover:border-primary/30 transition-colors disabled:opacity-50 text-left"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 bg-white border-t border-surface-border flex items-center gap-2 flex-shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question..."
              disabled={loading}
              maxLength={500}
              className="flex-1 min-w-0 bg-surface-subtle border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold transition-colors disabled:opacity-50 flex-shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
