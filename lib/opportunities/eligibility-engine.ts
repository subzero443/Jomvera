import type { FullStudentProfile } from "@/lib/opportunities/student-profile";

export type EligibilityStatus =
  | "eligible"
  | "partially_eligible"
  | "missing_info"
  | "not_eligible";

export interface ScholarshipEligibilityInput {
  title: string;
  summary: string;
  reward: string;
  fundingType: string;
  location: string;
  minCgpa5: number | null;
  verifiedCriteria: string[];
  excludedConditions: string[];
  degreeLevels: string[];
  academicLevels: string[];
  eligibleNationalities: string[];
  requiredCourses: string[];
  tags: string[];
}

export interface StructuredEligibilityAssessment {
  matchScore: number;
  eligibilityStatus: EligibilityStatus;
  fundingCoverage: string;
  reasons: string[];
  missingRequirements: string[];
  disqualifyingConditions: string[];
  verifiedCriteria: string[];
  aiExplanation: string;
}

export function formatFundingCoverage(fundingType: string, reward: string): string {
  switch (fundingType) {
    case "fully_funded":
      return "Fully Funded";
    case "partially_funded":
      return "Partially Funded";
    case "grant":
      return "Grant / Seed Capital";
    case "paid_internship":
      return "Paid Internship";
    case "prize":
      return "Competition Prize";
    default: {
      const r = reward.toLowerCase();
      if (r.includes("full") || r.includes("100%")) return "Fully Funded";
      if (r.includes("seed") || r.includes("grant")) return "Grant / Seed Capital";
      if (r.includes("₦") || r.includes("partial")) return "Partially Funded";
      return "Check Official Portal";
    }
  }
}

export function normalizeCgpaTo5(cgpaRaw: string, scale: string): number | null {
  const n = Number.parseFloat((cgpaRaw || "").trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  if (scale === "4.00") return Math.min(5, (n / 4) * 5);
  if (scale === "100") return Math.min(5, (n / 100) * 5);
  return Math.min(5, n);
}

/**
 * Deterministic eligibility evaluator that strictly separates verified criteria
 * from AI-generated narrative guidance. Never invents unstated requirements.
 */
export function assessStructuredEligibility(params: {
  profile: FullStudentProfile | null;
  scholarship: ScholarshipEligibilityInput;
}): StructuredEligibilityAssessment {
  const { profile, scholarship } = params;
  const fundingCoverage = formatFundingCoverage(
    scholarship.fundingType,
    scholarship.reward
  );
  const verifiedCriteria = scholarship.verifiedCriteria.filter(Boolean);
  const textBlob = [
    scholarship.title,
    scholarship.summary,
    scholarship.location,
    ...verifiedCriteria,
    ...scholarship.tags,
  ]
    .join(" ")
    .toLowerCase();

  if (!profile || profile.completionPct < 15) {
    return {
      matchScore: 0,
      eligibilityStatus: "missing_info",
      fundingCoverage,
      reasons: [],
      missingRequirements: [
        "Complete your Student Profile (country, degree level, course & CGPA) to calculate your exact match.",
      ],
      disqualifyingConditions: scholarship.excludedConditions.slice(0, 3),
      verifiedCriteria,
      aiExplanation:
        "Add your academic details in the Profile tab to see why you qualify, missing requirements, and your exact match percentage.",
    };
  }

  let score = 45;
  const reasons: string[] = [];
  const missingRequirements: string[] = [];
  const disqualifyingConditions: string[] = [];

  // 1. CGPA Check
  const studentCgpa5 = normalizeCgpaTo5(profile.cgpa, profile.cgpaScale);
  if (scholarship.minCgpa5 !== null) {
    if (studentCgpa5 === null) {
      missingRequirements.push(
        `Enter your CGPA to confirm the minimum ${scholarship.minCgpa5.toFixed(2)}/5.00 requirement.`
      );
    } else if (studentCgpa5 >= scholarship.minCgpa5) {
      score += 20;
      reasons.push(
        `Your CGPA (${profile.cgpa}/${profile.cgpaScale}) meets or exceeds the ${scholarship.minCgpa5.toFixed(2)}/5.00 minimum.`
      );
    } else {
      score -= 22;
      disqualifyingConditions.push(
        `Your CGPA (${profile.cgpa}/${profile.cgpaScale}) is below the listed minimum of ${scholarship.minCgpa5.toFixed(2)}/5.00.`
      );
    }
  } else {
    score += 10;
    reasons.push("No strict minimum CGPA cutoff published — holistic review.");
  }

  // 2. Nationality / Country Check
  const userNation = (profile.nationality || profile.country || "").trim().toLowerCase();
  if (!userNation) {
    missingRequirements.push("Add your nationality / country to confirm geographic eligibility.");
  } else {
    const eligNations = scholarship.eligibleNationalities.map((n) => n.toLowerCase());
    const matchesNation =
      eligNations.length === 0
        ? textBlob.includes(userNation) ||
          textBlob.includes("african") ||
          textBlob.includes("commonwealth") ||
          textBlob.includes("global") ||
          textBlob.includes("international") ||
          (userNation.includes("nigeria") && textBlob.includes("nigeria"))
        : eligNations.some(
            (n) =>
              n === "all" ||
              n === "global" ||
              n.includes(userNation) ||
              (n.includes("africa") &&
                /nigeria|ghana|kenya|south africa|rwanda|uganda|egypt|ethiopia/.test(
                  userNation
                ))
          );

    if (matchesNation) {
      score += 15;
      reasons.push(`Open to applicants from ${profile.nationality || profile.country}.`);
    } else if (eligNations.length > 0) {
      score -= 18;
      disqualifyingConditions.push(
        `Eligible nationalities list (${scholarship.eligibleNationalities.slice(0, 3).join(", ")}) may exclude ${profile.nationality || profile.country}.`
      );
    }
  }

  // 3. Degree / Academic Level Check
  const userLevel = `${profile.academicLevel} ${profile.preferredDegreeLevel}`.toLowerCase();
  const isUndergrad = /100|200|300|400|500|undergrad|final year/i.test(userLevel);
  const isPostgrad = /grad|master|msc|phd|doctoral|postgrad/i.test(userLevel);

  const oppIsPostgrad =
    /master|msc|phd|doctoral|postgrad|chevening|fulbright|erasmus|ptdf/i.test(textBlob) &&
    !/undergrad/i.test(textBlob);
  const oppIsUndergrad = /undergrad|100.?level|200.?level|300.?level/i.test(textBlob);

  if (!profile.academicLevel && !profile.preferredDegreeLevel) {
    missingRequirements.push("Specify your academic level or target degree level.");
  } else if (oppIsPostgrad && isPostgrad) {
    score += 12;
    reasons.push("Matches your postgraduate / graduate study track.");
  } else if (oppIsUndergrad && isUndergrad) {
    score += 12;
    reasons.push("Matches your undergraduate level.");
  } else if (oppIsPostgrad && isUndergrad && !/final year/i.test(userLevel)) {
    score -= 12;
    missingRequirements.push(
      "Requires a completed bachelor's degree — bookmark for final year / after graduation."
    );
  } else {
    score += 6;
  }

  // 4. Course / Interest Alignment
  const userCourse = (profile.course || "").trim().toLowerCase();
  const userInterests = `${profile.careerInterests} ${profile.skillsExtracurriculars}`.toLowerCase();
  if (userCourse) {
    const tokens = userCourse.split(/\s+/).filter((t) => t.length >= 4);
    if (
      tokens.some((t) => textBlob.includes(t)) ||
      textBlob.includes("all disciplines") ||
      textBlob.includes("all courses") ||
      textBlob.includes("stem")
    ) {
      score += 8;
      reasons.push(`Strong fit with ${profile.course}.`);
    }
  } else if (userInterests) {
    score += 4;
  }

  // 5. Funding Preference Alignment
  if (
    profile.preferredFunding &&
    /full/i.test(profile.preferredFunding) &&
    fundingCoverage === "Fully Funded"
  ) {
    score += 5;
    reasons.push("Matches your preference for fully funded opportunities.");
  }

  // 5.5 English Proficiency Check (IELTS / TOEFL / Duolingo / PTE / Cambridge / MOI)
  const requiresEnglish =
    /\b(ielts|toefl|duolingo|det|pte|english\s+proficiency|english\s+language\s+requirement|proof\s+of\s+english|cambridge\s+english)\b/i.test(
      textBlob
    ) ||
    /\b(uk|united kingdom|canada|united states|usa|australia|germany|erasmus|europe|chevening|commonwealth|fulbright|daad)\b/i.test(
      `${scholarship.location} ${scholarship.title}`.toLowerCase()
    );

  const testType = (profile.englishTestType || "").trim();
  const testScoreRaw = (profile.englishTestScore || "").trim();
  const testNum = Number.parseFloat(testScoreRaw);

  if (requiresEnglish) {
    if (!testType) {
      missingRequirements.push(
        "Add your English proficiency result (IELTS, TOEFL iBT, Duolingo, PTE, or MOI) to verify international eligibility."
      );
    } else if (testType === "MOI / Exempt") {
      score += 4;
      reasons.push(
        "English proof noted (Medium of Instruction / Exempt) — confirm this provider accepts MOI waivers."
      );
    } else if (testType === "IELTS" && Number.isFinite(testNum)) {
      const ieltsMatch = textBlob.match(/ielts[^0-9]{0,16}(\d(?:\.\d)?)/i);
      const minIelts = ieltsMatch ? Number.parseFloat(ieltsMatch[1]) : 6.5;
      if (testNum >= minIelts) {
        score += 8;
        reasons.push(
          `IELTS ${testScoreRaw} meets or exceeds the typical/listed ${minIelts.toFixed(1)} benchmark.`
        );
      } else {
        score -= 10;
        missingRequirements.push(
          `IELTS ${testScoreRaw} may be below the listed/typical ${minIelts.toFixed(1)} band — verify waiver or retake options.`
        );
      }
    } else if (testType === "TOEFL iBT" && Number.isFinite(testNum)) {
      const toeflMatch = textBlob.match(/toefl[^0-9]{0,18}(\d{2,3})/i);
      const minToefl = toeflMatch ? Number.parseInt(toeflMatch[1], 10) : 90;
      if (testNum >= minToefl) {
        score += 8;
        reasons.push(
          `TOEFL iBT ${testScoreRaw} meets or exceeds the listed/typical ${minToefl} benchmark.`
        );
      } else {
        score -= 10;
        missingRequirements.push(
          `TOEFL iBT ${testScoreRaw} may be below the listed/typical ${minToefl} score.`
        );
      }
    } else if (testType === "Duolingo English Test" && Number.isFinite(testNum)) {
      const detMatch = textBlob.match(/duolingo[^0-9]{0,18}(\d{2,3})/i);
      const minDet = detMatch ? Number.parseInt(detMatch[1], 10) : 115;
      if (testNum >= minDet) {
        score += 8;
        reasons.push(
          `Duolingo ${testScoreRaw} meets or exceeds the listed/typical ${minDet} benchmark (confirm provider accepts DET).`
        );
      } else {
        score -= 8;
        missingRequirements.push(
          `Duolingo ${testScoreRaw} may be below the typical ${minDet} benchmark.`
        );
      }
    } else if (testType === "PTE Academic" && Number.isFinite(testNum)) {
      const pteMatch = textBlob.match(/pte[^0-9]{0,18}(\d{2,3})/i);
      const minPte = pteMatch ? Number.parseInt(pteMatch[1], 10) : 60;
      if (testNum >= minPte) {
        score += 8;
        reasons.push(
          `PTE Academic ${testScoreRaw} meets or exceeds the listed/typical ${minPte} benchmark.`
        );
      } else {
        score -= 8;
        missingRequirements.push(
          `PTE Academic ${testScoreRaw} may be below the typical ${minPte} score.`
        );
      }
    } else if (testScoreRaw) {
      score += 5;
      reasons.push(`English proficiency recorded: ${testType} (${testScoreRaw}).`);
    }
  }

  // 6. Explicit Excluded Conditions Check
  for (const excl of scholarship.excludedConditions) {
    disqualifyingConditions.push(excl);
  }

  const clamped = Math.max(15, Math.min(98, Math.round(score)));
  let eligibilityStatus: EligibilityStatus = "partially_eligible";
  if (disqualifyingConditions.length > 0 && clamped < 55) {
    eligibilityStatus = "not_eligible";
  } else if (missingRequirements.length >= 2) {
    eligibilityStatus = "missing_info";
  } else if (clamped >= 76 && disqualifyingConditions.length === 0) {
    eligibilityStatus = "eligible";
  }

  const aiExplanation =
    eligibilityStatus === "eligible"
      ? `Strong match (${clamped}%). Your profile satisfies the key published requirements for ${scholarship.title}. Double-check the official portal link before applying.`
      : eligibilityStatus === "not_eligible"
        ? `Potential blocker detected for ${scholarship.title}. Review the disqualifying condition(s) above against the official provider guidelines before investing application time.`
        : eligibilityStatus === "missing_info"
          ? `Add the missing profile details listed above to get a definitive eligibility verdict for ${scholarship.title}.`
          : `Partial match (${clamped}%). You meet several criteria for ${scholarship.title} — verify the remaining notes on the official provider page.`;

  return {
    matchScore: clamped,
    eligibilityStatus,
    fundingCoverage,
    reasons: reasons.slice(0, 5),
    missingRequirements: missingRequirements.slice(0, 4),
    disqualifyingConditions: disqualifyingConditions.slice(0, 3),
    verifiedCriteria,
    aiExplanation,
  };
}
