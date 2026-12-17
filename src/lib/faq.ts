export interface FaqItem {
  question: string;
  answer: string;
}

export const PRIVACY_FAQS: FaqItem[] = [
  {
    question: "What happens to my photos?",
    answer:
      "When you add photos, they are decoded, cropped and rendered entirely inside your browser. They are never uploaded to PhotoWeave or any third-party server, and no account is required.",
  },
  {
    question: "What happens when I close or refresh the browser?",
    answer:
      "Your photos and edits stay in temporary browser memory while the tab is open. If you click “Save project” they are stored locally in this browser (IndexedDB) so you can reopen them later, and “Export project file” downloads a portable file you can import again. Otherwise refreshing or closing the tab discards everything — there is no cloud project or photo history to delete.",
  },
  {
    question: "Is anything stored locally?",
    answer:
      "Only when you choose to. Your light/dark theme, template favorites and saved style presets live in localStorage, and “Save project” stores the current photos and edits in this browser's IndexedDB on your device. Nothing is uploaded, and there are no tracking scripts or advertising cookies.",
  },
  {
    question: "Does face-aware cropping send my photos anywhere?",
    answer:
      "No. The MediaPipe face detector runtime and model are served from PhotoWeave's own site files (self-hosted, no third-party CDN requests) and detection runs entirely on your device. That feature needs WebGL; the rest of the editor works without it.",
  },
];
