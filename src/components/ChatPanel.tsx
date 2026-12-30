'use client';

import { useState } from 'react';
import { Bot, CheckCircle2, Send, Sparkles, X } from 'lucide-react';
import { Campaign } from '@/lib/types';

export interface PendingChatAction {
  action: 'approve_plan' | 'approve_all_drafts' | 'launch_campaign';
  campaignId: string;
  label: string;
  description: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  pendingConfirmation?: PendingChatAction;
  confirmed?: boolean;
}

interface ChatPanelProps {
  open: boolean;
  activeCampaign: Campaign | null;
  onClose: () => void;
  onSendMessage: (message: string) => Promise<{
    reply: string;
    pendingConfirmation?: PendingChatAction;
  }>;
  onConfirmAction: (action: PendingChatAction) => Promise<string>;
}

const EXAMPLE_PROMPTS = [
  'Plan a webinar for the Online MBA on Jan 14 with $4,000',
  'Approve the plan',
  'Approve all ready drafts',
  'Launch campaign',
];

export function ChatPanel({
  open,
  activeCampaign,
  onClose,
  onSendMessage,
  onConfirmAction,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Describe a Connected University event in plain language—for example: "Plan a webinar for the Online MBA on Jan 14 with $4,000". Every approval or launch requires your explicit confirmation.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  if (!open) return null;

  async function handleSubmit(textToSend?: string) {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await onSendMessage(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          pendingConfirmation: res.pendingConfirmation,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to process request.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleConfirm(msgId: string, action: PendingChatAction) {
    setSending(true);
    try {
      const outcome = await onConfirmAction(action);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, confirmed: true } : m)),
        {
          id: `c_${Date.now()}`,
          role: 'assistant',
          text: outcome,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `ce_${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Action blocked by server.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <aside className="w-full lg:w-96 shrink-0 bg-white border border-[#E2E7EE] rounded-lg flex flex-col h-[640px] lg:sticky lg:top-6">
      <div className="px-4 py-3.5 border-b border-[#E2E7EE] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#1D4ED8]" />
          <div>
            <div className="text-sm font-semibold text-[#13294B]">Planner Agent</div>
            <div className="text-[11px] text-[#64748B]">
              {activeCampaign ? `Active: ${activeCampaign.brief.program}` : 'No active campaign'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat panel"
          className="p-1 rounded hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#13294B] text-white'
                  : 'bg-[#F8FAFC] border border-[#E2E7EE] text-[#13294B]'
              }`}
            >
              {msg.text}
            </div>

            {msg.pendingConfirmation && (
              <div className="mt-2 w-full rounded-md border border-[#BFDBFE] bg-[#EFF6FF] p-3 space-y-2">
                <div className="text-xs font-medium text-[#13294B]">
                  Human confirmation required
                </div>
                <p className="text-[11px] text-[#334155]">
                  {msg.pendingConfirmation.description}
                </p>
                {msg.confirmed ? (
                  <div className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirmed
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => handleConfirm(msg.id, msg.pendingConfirmation!)}
                    className="inline-flex items-center gap-1.5 rounded bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {msg.pendingConfirmation.label}
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Quick suggestions */}
      <div className="px-4 py-2 border-t border-[#E2E7EE] flex flex-wrap gap-1.5 bg-[#FAFBFD]">
        {EXAMPLE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => handleSubmit(prompt)}
            className="text-[11px] px-2 py-1 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] truncate max-w-full cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="p-3 border-t border-[#E2E7EE] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask EDMO agent to plan or approve..."
          className="flex-1 rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send message"
          className="p-2 rounded-md bg-[#13294B] text-white hover:bg-[#1E3A63] disabled:opacity-40 cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}
