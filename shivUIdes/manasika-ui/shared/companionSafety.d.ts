// Types for shared/companionSafety.js (used by the TypeScript frontend).
export function isCrisisMessage(text: string): boolean;
export function isConcernMessage(text: string): boolean;
export function isMedicalRequest(text: string): boolean;
export function isPromptInjection(text: string): boolean;
export function isUsableSupportReply(text: string | null | undefined): boolean;
export function containsUnsafeAdvice(text: string): boolean;
export function stripTrailingQuestion(text: string): string;
export function trimToSentence(text: string, limit: number): string;
export const crisisResources: { links: { label: string; url: string }[]; numbers: string[] };
export const allowedLinkHosts: string[];
export const crisisReply: string;
export const medicalReply: string;
export const supportFooter: string;
export const noMatchReply: string;
export const literatureIntentPattern: RegExp;
export const psychologyLearningIntentPattern: RegExp;
export const personalSupportIntentPattern: RegExp;
export function dropIncompleteSentence(text: string): string;
