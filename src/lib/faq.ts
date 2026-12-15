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
      "Your selected photos and edits live only in temporary browser memory while the tab is open. Refreshing, closing the tab or leaving the page discards them — there is no cloud project or photo history to delete.",
  },
  {
    question: "Is anything stored locally?",
    answer:
      "PhotoWeave does not save your photos, collages or editing history in browser storage. The only local data is your light/dark theme preference. There are no tracking scripts or advertising cookies.",
  },
  {
    question: "Does face-aware cropping send my photos anywhere?",
    answer:
      "No. The MediaPipe face detector runtime and model are downloaded from a CDN the first time you enable face-aware cropping, then detection runs locally on your device. That feature needs an internet connection and WebGL; the rest of the editor works without it.",
  },
];
