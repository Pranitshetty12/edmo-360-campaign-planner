import {
  AdCopyAsset,
  CampaignRecommendation,
  ChannelType,
  EventBrief,
  LandingPageAsset,
  RegistrationFormAsset,
} from '../types';

export type GeneratedRecommendation = Omit<CampaignRecommendation, 'id' | 'selected'>;

export type GeneratedAdCopy = Pick<AdCopyAsset, 'headline' | 'body' | 'cta'>;

export type GeneratedLandingPage = Pick<
  LandingPageAsset,
  'heroHeadline' | 'heroSubheadline' | 'bodyCopy' | 'highlights' | 'ctaText' | 'slug'
>;

export type GeneratedRegistrationForm = Pick<
  RegistrationFormAsset,
  'formTitle' | 'introText' | 'submitLabel' | 'fields'
>;

export type ChatIntent =
  | {
      type: 'create_brief';
      brief: EventBrief;
      summary: string;
    }
  | {
      type: 'approve_plan';
      summary: string;
    }
  | {
      type: 'approve_all_drafts';
      summary: string;
    }
  | {
      type: 'launch_campaign';
      summary: string;
    }
  | {
      type: 'help';
      summary: string;
    };

export interface TextGenerator {
  readonly providerName: string;
  generateRecommendations(brief: EventBrief): Promise<GeneratedRecommendation[]>;
  generateAdCopy(
    brief: EventBrief,
    channel: ChannelType,
    variant?: number
  ): Promise<GeneratedAdCopy>;
  generateLandingPage(brief: EventBrief, variant?: number): Promise<GeneratedLandingPage>;
  generateRegistrationForm(
    brief: EventBrief,
    variant?: number
  ): Promise<GeneratedRegistrationForm>;
  parseChatPrompt(message: string): Promise<ChatIntent>;
}
