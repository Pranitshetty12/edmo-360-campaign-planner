'use client';

import { History, X } from 'lucide-react';
import { AuditLogEntry } from '@/lib/types';

interface AuditDrawerProps {
  open: boolean;
  logs: AuditLogEntry[];
  onClose: () => void;
}

export function AuditDrawer({ open, logs, onClose }: AuditDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/25">
      <div className="w-full max-w-lg bg-white h-full border-l border-[#E2E7EE] flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-[#E2E7EE] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#1D4ED8]" />
            <h2 className="font-serif text-lg font-medium text-[#13294B]">
              Audit Log ({logs.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit log"
            className="p-1.5 rounded hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E2E7EE]">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64748B]">
              No audit events recorded yet. Create a brief or approve an asset to see entries here.
            </div>
          ) : (
            logs.map((entry) => (
              <div key={entry.id} className="px-5 py-3.5 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#13294B]">
                    {entry.action}
                  </span>
                  <span className="font-mono text-[#64748B]">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-[#334155]">{entry.details}</p>
                <div className="flex items-center justify-between text-[#64748B] pt-0.5">
                  <span>
                    {entry.userName} (<span className="font-mono">{entry.userEmail}</span>)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569]">
                    {entry.userRole}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
