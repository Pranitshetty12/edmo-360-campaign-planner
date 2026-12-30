import { TextGenerator } from './interface';
import { LlmTextGenerator } from './llm-generator';
import { TemplateTextGenerator } from './template-generator';

export function getTextGenerator(): TextGenerator {
  const forceTemplate = process.env.EDMO_FORCE_TEMPLATE === 'true';
  const hasLlmKey = Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);

  if (!forceTemplate && hasLlmKey) {
    return new LlmTextGenerator();
  }
  return new TemplateTextGenerator();
}

export type { TextGenerator } from './interface';
export { TemplateTextGenerator } from './template-generator';
export { LlmTextGenerator } from './llm-generator';
