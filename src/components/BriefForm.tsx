'use client';

import { useState } from 'react';
import { Calendar, DollarSign, Sparkles, Target, Users } from 'lucide-react';
import { EventBrief, EventType } from '@/lib/types';

interface BriefFormProps {
  onCreated: (brief: EventBrief) => Promise<void>;
  submitting: boolean;
}

const EVENT_TYPES: EventType[] = [
  'Webinar',
  'Open House',
  'Info Session',
  'Campus Tour',
  'Application Workshop',
];

const PRESETS: { label: string; brief: EventBrief }[] = [
  {
    label: 'Online MBA Webinar ($4,000)',
    brief: {
      eventType: 'Webinar',
      program: 'Online MBA',
      title: 'Online MBA Spring Executive Webinar',
      dateTime: '2027-01-14T18:00',
      audience: 'Mid-career working professionals with 3–8 years of experience',
      registrationGoal: 140,
      paidBudget: 4000,
    },
  },
  {
    label: 'MS Data Science Info Session ($6,500)',
    brief: {
      eventType: 'Info Session',
      program: 'MS in Data Science',
      title: 'Inside the MS in Data Science Curriculum',
      dateTime: '2027-02-04T19:00',
      audience: 'STEM graduates and early-career analysts seeking applied ML skills',
      registrationGoal: 210,
      paidBudget: 6500,
    },
  },
];

export function BriefForm({ onCreated, submitting }: BriefFormProps) {
  const [form, setForm] = useState<EventBrief>(PRESETS[0].brief);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.title.trim() || !form.program.trim() || !form.audience.trim()) {
      setError('Complete the program, title, and target audience fields before generating options.');
      return;
    }
    try {
      await onCreated({
        ...form,
        registrationGoal: Number(form.registrationGoal),
        paidBudget: Number(form.paidBudget),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create campaign brief.');
    }
  }

  return (
    <div className="bg-white border border-[#E2E7EE] rounded-lg">
      <div className="px-6 py-5 border-b border-[#E2E7EE] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-medium text-[#13294B]">
            Event Campaign Brief
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            Define the Connected University event parameters to generate tailored channel recommendations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#64748B]">Quick fill:</span>
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setForm(preset.brief)}
              className="text-xs px-2.5 py-1.5 rounded border border-[#CBD5E1] text-[#13294B] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-5">
        {error && (
          <div className="p-3 rounded border border-[#FECACA] bg-[#FEF2F2] text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="eventType" className="block text-sm font-medium text-[#13294B] mb-1.5">
              Event type
            </label>
            <select
              id="eventType"
              value={form.eventType}
              onChange={(e) => setForm({ ...form, eventType: e.target.value as EventType })}
              className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
            >
              {EVENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="program" className="block text-sm font-medium text-[#13294B] mb-1.5">
              Academic program
            </label>
            <input
              id="program"
              type="text"
              value={form.program}
              onChange={(e) => setForm({ ...form, program: e.target.value })}
              placeholder="e.g., Online MBA"
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
              required
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="title" className="block text-sm font-medium text-[#13294B] mb-1.5">
              Event title
            </label>
            <input
              id="title"
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Online MBA Spring Executive Webinar"
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
              required
            />
          </div>

          <div>
            <label htmlFor="dateTime" className="block text-sm font-medium text-[#13294B] mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#64748B]" />
                Date and time
              </span>
            </label>
            <input
              id="dateTime"
              type="datetime-local"
              value={form.dateTime}
              onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
              required
            />
          </div>

          <div>
            <label htmlFor="audience" className="block text-sm font-medium text-[#13294B] mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#64748B]" />
                Target audience
              </span>
            </label>
            <input
              id="audience"
              type="text"
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
              placeholder="e.g., Working professionals with 3–8 years of experience"
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
              required
            />
          </div>

          <div>
            <label
              htmlFor="registrationGoal"
              className="block text-sm font-medium text-[#13294B] mb-1.5"
            >
              <span className="inline-flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#64748B]" />
                Registration goal
              </span>
            </label>
            <input
              id="registrationGoal"
              type="number"
              min={1}
              max={50000}
              value={form.registrationGoal}
              onChange={(e) => setForm({ ...form, registrationGoal: Number(e.target.value) })}
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#13294B] font-mono focus:outline-none focus:border-[#1D4ED8]"
              required
            />
          </div>

          <div>
            <label htmlFor="paidBudget" className="block text-sm font-medium text-[#13294B] mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-[#64748B]" />
                Paid media budget (USD)
              </span>
            </label>
            <input
              id="paidBudget"
              type="number"
              min={0}
              max={1000000}
              step={100}
              value={form.paidBudget}
              onChange={(e) => setForm({ ...form, paidBudget: Number(e.target.value) })}
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#13294B] font-mono focus:outline-none focus:border-[#1D4ED8]"
              required
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#E2E7EE] flex items-center justify-between">
          <p className="text-xs text-[#64748B]">
            Connected University · All generated data uses fictional <span className="font-mono">example.edu</span> addresses.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-md bg-[#13294B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A63] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {submitting ? 'Generating recommendations...' : 'Generate channel recommendations'}
          </button>
        </div>
      </form>
    </div>
  );
}
