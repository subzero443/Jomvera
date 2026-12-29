"use client";

import React, { useMemo } from "react";
import InteractiveQuizCard, {
  parseQuizFromContent,
} from "@/components/jomvera/InteractiveQuizCard";

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const pattern =
    /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong
          key={key++}
          className="font-extrabold text-neutral-950 dark:text-white"
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={key++}
          className="rounded-md bg-neutral-100 px-1.5 py-0.5 font-mono text-[0.88em] text-neutral-900 dark:bg-neutral-800 dark:text-[#FCBC0C]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (linkMatch) {
        parts.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#A36D00] underline decoration-amber-300 underline-offset-2 hover:text-neutral-950 dark:text-[#FCBC0C]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderMarkdownBlocks(content: string): React.ReactNode[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: Array<{ ordered: boolean; text: string }> = [];
  let key = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const Tag = isOrdered ? "ol" : "ul";
    blocks.push(
      <Tag
        key={`list-${key++}`}
        className={`space-y-1.5 pl-5 ${isOrdered ? "list-decimal" : "list-disc"} marker:text-[#C68400] dark:marker:text-[#FCBC0C]`}
      >
        {listItems.map((item, idx) => (
          <li key={idx} className="pl-0.5 leading-[1.6]">
            {renderInline(item.text)}
          </li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flushList();
      blocks.push(
        <p
          key={`h-${key++}`}
          className="pt-1 text-[13.5px] font-black text-neutral-950 sm:text-[14.5px] dark:text-white"
        >
          {renderInline(headingMatch[1])}
        </p>
      );
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) flushList();
      listItems.push({ ordered: false, text: bulletMatch[1] });
      continue;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList();
      listItems.push({ ordered: true, text: orderedMatch[1] });
      continue;
    }

    flushList();
    blocks.push(
      <p key={`p-${key++}`} className="leading-[1.65]">
        {renderInline(line)}
      </p>
    );
  }

  flushList();
  return blocks;
}

/**
 * Lightweight, XSS-safe Markdown renderer for Jomvera AI conversational replies.
 * Renders pure React elements without dangerouslySetInnerHTML, and upgrades quiz
 * questions into interactive checkbox cards when `onSubmitQuiz` is provided.
 */
export default function FormattedAiMessage({
  content,
  streaming = false,
  disabled = false,
  onSubmitQuiz,
}: {
  content: string;
  streaming?: boolean;
  disabled?: boolean;
  onSubmitQuiz?: (formattedMessage: string) => void;
}) {
  const parsedQuiz = useMemo(() => {
    if (streaming || !onSubmitQuiz) return null;
    return parseQuizFromContent(content);
  }, [content, streaming, onSubmitQuiz]);

  if (parsedQuiz && onSubmitQuiz) {
    return (
      <div className="space-y-2.5 text-[13.5px] font-medium text-neutral-800 sm:text-[14.5px] dark:text-neutral-100">
        {parsedQuiz.introText && renderMarkdownBlocks(parsedQuiz.introText)}
        <InteractiveQuizCard
          questions={parsedQuiz.questions}
          disabled={disabled}
          onSubmit={onSubmitQuiz}
        />
        {parsedQuiz.outroText && renderMarkdownBlocks(parsedQuiz.outroText)}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 text-[13.5px] font-medium text-neutral-800 sm:text-[14.5px] dark:text-neutral-100">
      {renderMarkdownBlocks(content)}
      {streaming && (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-[#E5A00D] align-middle"
        />
      )}
    </div>
  );
}
