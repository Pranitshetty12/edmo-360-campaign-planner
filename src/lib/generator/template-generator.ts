import { CHANNEL_CATALOG, ChannelType, EventBrief, EventType } from '../types';
import {
  ChatIntent,
  GeneratedAdCopy,
  GeneratedLandingPage,
  GeneratedRecommendation,
  GeneratedRegistrationForm,
  TextGenerator,
} from './interface';

function clamp(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, Math.max(0, max - 1)).trimEnd() + '…';
}

function formatShortDate(dateTime: string): string {
  const parsed = new Date(dateTime);
  if (Number.isNaN(parsed.getTime())) {
    return dateTime || 'Upcoming Date';
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export class TemplateTextGenerator implements TextGenerator {
  readonly providerName = 'template-offline-v1';

  async generateRecommendations(brief: EventBrief): Promise<GeneratedRecommendation[]> {
    const paidBudget = Math.max(0, Number(brief.paidBudget) || 0);
    const shortDate = formatShortDate(brief.dateTime);

    // Distribute paid budget across 4 paid channels + modest production/boost budget for organic/email
    const googleBudget = Math.round(paidBudget * 0.32);
    const metaBudget = Math.round(paidBudget * 0.28);
    const linkedinBudget = Math.round(paidBudget * 0.25);
    const retargetingBudget = Math.max(0, paidBudget - googleBudget - metaBudget - linkedinBudget);
    const emailBudget = Math.max(120, Math.round(brief.registrationGoal * 1.5));
    const organicBudget = Math.max(150, Math.round(brief.registrationGoal * 2));

    const items: {
      channel: ChannelType;
      audience: string;
      reason: string;
      budget: number;
    }[] = [
      {
        channel: 'google_search',
        audience: `High-intent searchers researching ${brief.program} programs (${brief.audience})`,
        reason: `Captures prospective students actively comparing ${brief.program} options ahead of ${shortDate}.`,
        budget: googleBudget,
      },
      {
        channel: 'meta',
        audience: `Lookalike & interest-based ${brief.audience} within Connected University regions`,
        reason: `Drives broad discovery and event sign-ups for the ${brief.eventType.toLowerCase()} with visual storytelling.`,
        budget: metaBudget,
      },
      {
        channel: 'linkedin',
        audience: `Working professionals and degree-seekers matching "${brief.audience}"`,
        reason: `Reaches career-focused candidates exploring ${brief.program} credentials with strong lead quality.`,
        budget: linkedinBudget,
      },
      {
        channel: 'retargeting',
        audience: `Recent visitors to connected.example.edu/${slugify(brief.program)} who have not registered`,
        reason: `Re-engages warm prospects at the lowest paid cost per registration before the event date.`,
        budget: retargetingBudget,
      },
      {
        channel: 'email',
        audience: `Connected University inquiry pool interested in ${brief.program} (opted-in contacts)`,
        reason: `Converts existing inquiries with a direct invitation and calendar reminder sequence.`,
        budget: emailBudget,
      },
      {
        channel: 'organic',
        audience: `Connected University social followers, alumni network, and faculty channels`,
        reason: `Builds authentic peer and faculty visibility around "${brief.title}" with minimal spend.`,
        budget: organicBudget,
      },
    ];

    return items.map((item) => {
      const cpr = CHANNEL_CATALOG[item.channel].defaultCpr;
      return {
        channel: item.channel,
        audience: item.audience,
        reason: item.reason,
        budget: item.budget,
        costPerRegistration: cpr,
        estimatedRegistrations: Math.floor(item.budget / cpr),
      };
    });
  }

  async generateAdCopy(
    brief: EventBrief,
    channel: ChannelType,
    variant = 0
  ): Promise<GeneratedAdCopy> {
    const meta = CHANNEL_CATALOG[channel];
    const shortDate = formatShortDate(brief.dateTime);
    const v = Math.abs(variant) % 3;

    let headline = '';
    let body = '';
    let cta = 'Register Now';

    switch (channel) {
      case 'google_search': {
        const headlines = [
          `${brief.program} ${brief.eventType}`,
          `CU ${brief.program} Info`,
          `Explore ${brief.program}`,
        ];
        const bodies = [
          `Join Connected University on ${shortDate}. Meet faculty and explore ${brief.program}.`,
          `Attend our ${brief.eventType.toLowerCase()} on ${shortDate}. Learn curriculum & admissions steps.`,
          `Discover Connected University's ${brief.program} on ${shortDate}. Live faculty Q&A included.`,
        ];
        headline = clamp(headlines[v], meta.headlineLimit);
        body = clamp(bodies[v], meta.bodyLimit);
        cta = 'Save Your Spot';
        break;
      }
      case 'meta': {
        const headlines = [
          `Join Our ${brief.program} ${brief.eventType}`,
          `Inside Connected U: ${brief.program}`,
          `${shortDate}: ${brief.program} Live Session`,
        ];
        const bodies = [
          `Curious about ${brief.program} at Connected University? Join us on ${shortDate} for a live overview and faculty Q&A.`,
          `Meet ${brief.program} faculty and advisors on ${shortDate}. Get clear answers on curriculum, schedule, and how to apply.`,
          `Take a closer look at ${brief.program}. Reserve your seat for "${brief.title}" on ${shortDate}.`,
        ];
        headline = clamp(headlines[v], meta.headlineLimit);
        body = clamp(bodies[v], meta.bodyLimit);
        cta = 'Register Free';
        break;
      }
      case 'linkedin': {
        const headlines = [
          `Connected University ${brief.program} — Live ${brief.eventType} (${shortDate})`,
          `Explore the ${brief.program} Curriculum at Connected University`,
          `Faculty & Admissions Q&A: ${brief.program} on ${shortDate}`,
        ];
        const bodies = [
          `Designed for ${brief.audience}. Join our ${brief.eventType.toLowerCase()} on ${shortDate} to review coursework, flexibility, and application timelines.`,
          `Considering your next academic step? Connect with Connected University's ${brief.program} faculty on ${shortDate} for an interactive session.`,
          `Learn how Connected University structures its ${brief.program} for busy learners. Attend "${brief.title}" on ${shortDate}.`,
        ];
        headline = clamp(headlines[v], meta.headlineLimit);
        body = clamp(bodies[v], meta.bodyLimit);
        cta = 'Reserve a Seat';
        break;
      }
      case 'retargeting': {
        const headlines = [
          `Still Exploring ${brief.program}?`,
          `Don't Miss ${shortDate} Session`,
          `Your ${brief.program} Questions Answered`,
        ];
        const bodies = [
          `Save your spot for Connected University's ${brief.eventType.toLowerCase()} on ${shortDate}.`,
          `Join faculty live on ${shortDate} to walk through the ${brief.program} curriculum.`,
          `Registration is open for "${brief.title}" on ${shortDate}. Reserve in 60 seconds.`,
        ];
        headline = clamp(headlines[v], meta.headlineLimit);
        body = clamp(bodies[v], meta.bodyLimit);
        cta = 'Complete Registration';
        break;
      }
      case 'organic': {
        const headlines = [
          `We're hosting "${brief.title}" on ${shortDate} for future ${brief.program} students`,
          `Live ${brief.eventType}: Get to know Connected University's ${brief.program}`,
          `Mark your calendar for ${shortDate}: ${brief.program} Faculty Q&A`,
        ];
        const bodies = [
          `Thinking about ${brief.program}? Join faculty and current students on ${shortDate} for "${brief.title}". We'll cover courses, campus resources, and application tips—bring your questions!`,
          `Connected University invites ${brief.audience} to our upcoming ${brief.eventType.toLowerCase()} on ${shortDate}. Hear directly from program advisors and see what makes our community unique.`,
          `Registration is live for "${brief.title}" (${shortDate}). Explore the ${brief.program} syllabus, meet the team, and learn how to prepare a strong application.`,
        ];
        headline = clamp(headlines[v], meta.headlineLimit);
        body = clamp(bodies[v], meta.bodyLimit);
        cta = 'RSVP Today';
        break;
      }
      case 'email': {
        const headlines = [
          `You're invited: ${brief.title} (${shortDate})`,
          `Explore ${brief.program} at Connected University on ${shortDate}`,
          `Join our ${brief.program} ${brief.eventType} — ${shortDate}`,
        ];
        const bodies = [
          `Hello,\n\nWe invite you to join Connected University for "${brief.title}" on ${shortDate}. During this ${brief.eventType.toLowerCase()}, ${brief.program} faculty and enrollment advisors will walk through the curriculum, learning format, and application checklist, followed by open Q&A.\n\nWarm regards,\nConnected University Marketing & Enrollment\nevents@example.edu`,
          `Hello,\n\nThank you for your interest in ${brief.program} at Connected University. Reserve your seat for our ${shortDate} ${brief.eventType.toLowerCase()} to hear directly from faculty, review key dates, and ask questions about the student experience.\n\nBest,\nConnected University Events Team\nevents@example.edu`,
          `Hello,\n\nSeats are open for "${brief.title}" on ${shortDate}. Whether you are just starting your research or preparing your application for ${brief.program}, this session is built for ${brief.audience}.\n\nSee you there,\nConnected University\nevents@example.edu`,
        ];
        headline = clamp(headlines[v], meta.headlineLimit);
        body = clamp(bodies[v], meta.bodyLimit);
        cta = 'Confirm Your Attendance';
        break;
      }
    }

    return { headline, body, cta };
  }

  async generateLandingPage(brief: EventBrief, variant = 0): Promise<GeneratedLandingPage> {
    const shortDate = formatShortDate(brief.dateTime);
    const v = Math.abs(variant) % 3;

    const heroHeadlines = [
      `${brief.title}`,
      `Discover ${brief.program} at Connected University`,
      `Connected University Presents: ${brief.title}`,
    ];

    const heroSubheadlines = [
      `An interactive ${brief.eventType.toLowerCase()} on ${shortDate} tailored for ${brief.audience}.`,
      `Meet ${brief.program} faculty, explore coursework, and get your admissions questions answered live on ${shortDate}.`,
      `Join our ${shortDate} ${brief.eventType.toLowerCase()} to see how Connected University supports ${brief.audience}.`,
    ];

    const bodyCopies = [
      `Join Connected University for "${brief.title}" to get an inside look at the ${brief.program} curriculum, student support services, and upcoming application milestones. Designed specifically for ${brief.audience}, this session includes a live Q&A with faculty and enrollment counselors. Questions before the event? Contact admissions-events@example.edu.`,
      `Choosing the right ${brief.program} takes clear information. During this ${brief.eventType.toLowerCase()} on ${shortDate}, you will hear directly from Connected University faculty about course structure, scheduling options, and how to submit a thoughtful application. Reach us anytime at admissions-events@example.edu.`,
      `Reserve your spot for "${brief.title}" on ${shortDate}. We will cover the ${brief.program} academic roadmap, tuition and financial aid resources, and student community highlights tailored for ${brief.audience}. Email admissions-events@example.edu for accessibility accommodations.`,
    ];

    return {
      heroHeadline: heroHeadlines[v],
      heroSubheadline: heroSubheadlines[v],
      bodyCopy: bodyCopies[v],
      highlights: [
        `Live overview of the ${brief.program} curriculum and learning format`,
        `Q&A with Connected University faculty and student advisors`,
        `Clear walkthrough of application materials and upcoming deadlines`,
      ],
      ctaText: 'Reserve Your Seat',
      slug: `${slugify(brief.program)}-${slugify(brief.eventType)}-${slugify(shortDate)}`,
    };
  }

  async generateRegistrationForm(
    brief: EventBrief,
    variant = 0
  ): Promise<GeneratedRegistrationForm> {
    const shortDate = formatShortDate(brief.dateTime);
    const v = Math.abs(variant) % 2;

    return {
      formTitle:
        v === 0
          ? `Register for ${brief.title}`
          : `RSVP: ${brief.program} ${brief.eventType} (${shortDate})`,
      introText: `Complete this brief form to receive your confirmation link and event reminders for Connected University's ${brief.program} ${brief.eventType.toLowerCase()} on ${shortDate}.`,
      submitLabel: v === 0 ? 'Complete Registration' : 'Confirm My Seat',
      fields: [
        {
          id: 'full_name',
          label: 'Full Name',
          type: 'text',
          required: true,
          included: true,
        },
        {
          id: 'email',
          label: 'Email Address',
          type: 'email',
          required: true,
          included: true,
        },
        {
          id: 'target_term',
          label: 'Intended Start Term',
          type: 'select',
          required: true,
          included: true,
        },
        {
          id: 'phone',
          label: 'Mobile Phone (Optional SMS Reminder)',
          type: 'tel',
          required: false,
          included: true,
        },
        {
          id: 'email_consent',
          label:
            'Email Consent: I agree to receive event reminders and Connected University program emails (unsubscribe anytime).',
          type: 'consent',
          required: true,
          included: true,
        },
      ],
    };
  }

  async parseChatPrompt(message: string): Promise<ChatIntent> {
    const lower = message.toLowerCase().trim();

    if (/\blaunch\b/.test(lower)) {
      return {
        type: 'launch_campaign',
        summary:
          'Ready to run the final launch confirmation for the active campaign once all assets are approved.',
      };
    }

    if (/\bapprove\b.*\b(draft|asset|all|copy|page|form)\b/.test(lower)) {
      return {
        type: 'approve_all_drafts',
        summary:
          'Ready to validate compliance checks and approve all eligible draft assets for the active campaign.',
      };
    }

    if (/\bapprove\b.*\b(plan|recommendation|channel|option)\b/.test(lower)) {
      return {
        type: 'approve_plan',
        summary:
          'Ready to approve the selected channel recommendations and generate campaign drafts.',
      };
    }

    // Parse "Plan a webinar for the Online MBA on Jan 14 with $4,000"
    const eventTypeMatch = lower.match(
      /\b(webinar|open house|info session|campus tour|application workshop)\b/i
    );
    const eventTypeMap: Record<string, EventType> = {
      webinar: 'Webinar',
      'open house': 'Open House',
      'info session': 'Info Session',
      'campus tour': 'Campus Tour',
      'application workshop': 'Application Workshop',
    };
    const eventType: EventType = eventTypeMatch
      ? eventTypeMap[eventTypeMatch[1].toLowerCase()]
      : 'Webinar';

    const budgetMatch = message.match(/\$\s?([\d,]+(?:\.\d+)?)/);
    const paidBudget = budgetMatch
      ? Math.max(500, Math.round(Number(budgetMatch[1].replace(/,/g, ''))))
      : 4000;

    const goalMatch = message.match(/(\d+)\s*(?:registrations?|regs|attendees|sign-?ups)/i);
    const registrationGoal = goalMatch
      ? Math.max(10, Number(goalMatch[1]))
      : Math.max(40, Math.round(paidBudget / 32));

    // Extract program name after "for the" or "for"
    const programMatch = message.match(
      /\bfor\s+(?:the\s+)?([A-Za-z0-9 &/-]+?)(?=\s+(?:on|with|targeting|budget|goal|at|$))/i
    );
    const program = programMatch ? programMatch[1].trim() : 'Online MBA';

    // Extract date after "on"
    const dateMatch = message.match(
      /\bon\s+([A-Za-z]+\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2})/i
    );
    let dateTime = '2027-01-14T18:00';
    if (dateMatch) {
      const rawDate = dateMatch[1];
      const withYear = /\d{4}/.test(rawDate) ? rawDate : `${rawDate}, 2027`;
      const parsed = new Date(withYear);
      if (!Number.isNaN(parsed.getTime())) {
        const y = parsed.getFullYear();
        const m = String(parsed.getMonth() + 1).padStart(2, '0');
        const d = String(parsed.getDate()).padStart(2, '0');
        dateTime = `${y}-${m}-${d}T18:00`;
      }
    }

    const audienceMatch = message.match(/\btargeting\s+([^.,;]+)/i);
    const audience = audienceMatch
      ? audienceMatch[1].trim()
      : `Prospective ${program} candidates and working professionals`;

    if (
      /\b(plan|create|new|build|start|webinar|open house|info session|campus tour|workshop|\$)\b/i.test(
        message
      )
    ) {
      const brief: EventBrief = {
        eventType,
        program,
        title: `${program} ${eventType}`,
        dateTime,
        audience,
        registrationGoal,
        paidBudget,
      };

      return {
        type: 'create_brief',
        brief,
        summary: `Parsed brief for "${brief.title}" (${brief.program}) on ${formatShortDate(brief.dateTime)} with $${brief.paidBudget.toLocaleString()} paid budget and a goal of ${brief.registrationGoal} registrations.`,
      };
    }

    return {
      type: 'help',
      summary:
        'Try saying: "Plan a webinar for the Online MBA on Jan 14 with $4,000", "Approve the plan", "Approve all ready drafts", or "Launch campaign".',
    };
  }
}
