export type BountyStatus = "open" | "reviewing" | "completed";
export type SubmissionStatus =
  | "applied"
  | "selected"
  | "submitted"
  | "approved"
  | "rejected";

export interface BountyCampaignItem {
  id: string;
  brandName: string;
  title: string;
  brief: string;
  rules: string[];
  contentRequirement: string;
  totalBudget: number;
  creatorSlots: number;
  payoutPerCreator: number;
  platformFeePercent: number;
  deadline: string;
  status: BountyStatus;
}

export interface BountySubmissionItem {
  id: string;
  campaignId: string;
  creatorName: string;
  creatorHandle: string;
  campus: string;
  pitchNote: string;
  videoUrl: string;
  status: SubmissionStatus;
  payoutAmount: number;
  paymentRef?: string;
  paymentStatus: "pending" | "recorded" | "paid";
  submittedAt: string;
}

export const INITIAL_BOUNTY_CAMPAIGNS: BountyCampaignItem[] = [
  {
    id: "bounty-fashion-challenge",
    brandName: "Loom & Lagos Fashion",
    title: "Jomvera Creator Challenge: Promote a new fashion brand",
    brief:
      "Produce an original video showcasing campus streetwear fits and everyday confidence. 10 selected creators will be reviewed by the brand, and each approved creator receives ₦10,000.",
    rules: [
      "10 selected creators produce 1 original video (20–60s)",
      "Include #JomveraCreatorChallenge in your caption",
      "Clear audio, natural lighting, and original editing",
      "Brand reviews submissions before payout approval",
    ],
    contentRequirement: "Original Video",
    totalBudget: 100000,
    creatorSlots: 10,
    payoutPerCreator: 10000,
    platformFeePercent: 10,
    deadline: "Closes in 12 days",
    status: "open",
  },
  {
    id: "bounty-fintech-campus",
    brandName: "PayGrid Student Wallet",
    title: "Campus Cashless Skit Challenge",
    brief:
      "Create a funny, relatable 30-second campus skit showing splitting food bills with friends. 8 approved creators earn ₦15,000 each.",
    rules: [
      "Original comedy skit or POV reel",
      "Mention instant zero-fee campus transfers",
      "Tag @paygrid_africa on Jomvera",
    ],
    contentRequirement: "Original Video",
    totalBudget: 120000,
    creatorSlots: 8,
    payoutPerCreator: 15000,
    platformFeePercent: 10,
    deadline: "Closes in 19 days",
    status: "open",
  },
];

export const INITIAL_BOUNTY_SUBMISSIONS: BountySubmissionItem[] = [
  {
    id: "sub-1",
    campaignId: "bounty-fashion-challenge",
    creatorName: "Amara Nwosu",
    creatorHandle: "amara_designs",
    campus: "UNN • Nsukka",
    pitchNote: "3-outfit transition reel shot around Faculty of Arts.",
    videoUrl:
      "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    status: "approved",
    payoutAmount: 10000,
    paymentRef: "JMV_BNT_88421",
    paymentStatus: "paid",
    submittedAt: "2h ago",
  },
  {
    id: "sub-2",
    campaignId: "bounty-fashion-challenge",
    creatorName: "Tobi Adeyemi",
    creatorHandle: "tobi_unilag",
    campus: "UNILAG • Lagos",
    pitchNote: "Campus runway POV in front of Senate Building.",
    videoUrl:
      "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    status: "submitted",
    payoutAmount: 10000,
    paymentStatus: "pending",
    submittedAt: "35m ago",
  },
  {
    id: "sub-3",
    campaignId: "bounty-fashion-challenge",
    creatorName: "Kwame Mensah",
    creatorHandle: "kwame_legon",
    campus: "Univ. of Ghana • Accra",
    pitchNote: "Day-to-night minimalist styling breakdown.",
    videoUrl:
      "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    status: "submitted",
    payoutAmount: 10000,
    paymentStatus: "pending",
    submittedAt: "18m ago",
  },
];

export function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`;
}
