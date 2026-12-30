import { useState } from 'react';
import { X, Send } from 'lucide-react';
import type { ChatMessage } from '../types';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  onClose: () => void;
}

export function ChatPanel({ messages, onSend, onClose }: ChatPanelProps) {
  const [text, setText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text.trim());
    setText('');
  };

  return (
    <div
      className="glass-panel"
      style={{
        position: 'fixed',
        right: 'calc(14px + var(--safe-right))',
        bottom: 'calc(14px + var(--safe-bottom))',
        width: 'min(320px, 88vw)',
        height: 290,
        zIndex: 52,
        borderRadius: 16,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderBottom: '1px solid var(--border-subtle)' }}>
        <span className="font-display" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#38bdf8', letterSpacing: '0.1em' }}>
          SQUAD CHAT
        </span>
        <button onClick={onClose}><X size={15} /></button>
      </div>

      <div className="chat-scroll" style={{ flex: 1, padding: 10, display: 'grid', gap: 6, alignContent: 'start' }}>
        {messages.length === 0 ? (
          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Say hello to your party!</div>
        ) : (
          messages.map((m) => (
            <div key={m.id} style={{ fontSize: '0.78rem', lineHeight: 1.35 }}>
              <strong style={{ color: '#c084fc' }}>{m.displayName}: </strong>
              <span style={{ color: '#e2e8f0' }}>{m.text}</span>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 6, padding: 8, borderTop: '1px solid var(--border-subtle)' }}>
        <input className="echo-input" style={{ padding: '7px 10px', fontSize: '0.8rem' }} placeholder="Message..." value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn-primary" style={{ padding: '7px 11px' }}><Send size={14} /></button>
      </form>
    </div>
  );
}
