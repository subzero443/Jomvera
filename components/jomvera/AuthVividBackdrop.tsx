"use client";

import React from "react";
import {
  Heart,
  MessageCircle,
  Repeat2,
  Share2,
  Search,
  MapPin,
  Send,
  Check,
  Sparkles,
} from "lucide-react";

function MiniVerifiedTick() {
  return (
    <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950">
      <Check className="h-2.5 w-2.5 stroke-[3.5]" />
    </span>
  );
}

/**
 * Vivid semi-transparent background collage showcasing realistic Jomvera UI
 * screenshots of the Post Feed, Profile Page, and Direct Messages behind the
 * Login and Register cards across mobile, tablet, and desktop screens.
 */
export default function AuthVividBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="jomvera-auth-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden select-none bg-[#F7F6F0]"
    >
      {/* Subtle warm golden ambient highlights */}
      <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#FCBC0C]/25 blur-3xl" />
      <div className="absolute -right-20 bottom-10 h-96 w-96 rounded-full bg-[#FCBC0C]/20 blur-3xl" />

      {/* Collage Canvas */}
      <div className="relative mx-auto h-full w-full max-w-[1520px]">
        {/* SCREENSHOT 1: Jomvera Post Feed (Left / Top-Left) */}
        <div className="absolute -left-6 top-3 w-[320px] -rotate-2 opacity-100 sm:left-4 sm:top-6 sm:w-[375px] lg:left-8 lg:top-8 lg:w-[415px]">
          <div className="overflow-hidden rounded-3xl border border-neutral-300/90 bg-white shadow-[0_24px_65px_rgba(10,10,10,0.16)]">
            {/* Feed Header */}
            <div className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3">
              <div className="flex items-center gap-4">
                <span className="text-base font-black tracking-tight">
                  <span className="text-[#E5A00D]">Jom</span>
                  <span className="text-neutral-950">vera.</span>
                </span>
                <div className="flex items-center gap-3 text-xs">
                  <span className="border-b-2 border-[#FCBC0C] pb-0.5 font-black text-neutral-950">
                    Feed
                  </span>
                  <span className="font-bold text-neutral-400">Following</span>
                </div>
              </div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 text-neutral-700">
                <Search className="h-3.5 w-3.5" />
              </span>
            </div>

            {/* Post Card 1 */}
            <div className="border-b border-neutral-100 p-4">
              <div className="flex items-start gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=120&q=80"
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-[#FCBC0C]/40"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="truncate text-xs font-extrabold text-neutral-950">
                      Tobi Adeyemi
                    </span>
                    <MiniVerifiedTick />
                    <span className="truncate text-[10px] font-semibold text-neutral-500">
                      @tobi_futa · 12m
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-800">
                    Campus Tech Fest demo day was unreal! Student founders
                    pitched live and locked in grants 🚀{" "}
                    <span className="font-bold text-[#C68400]">#FUTA</span>{" "}
                    <span className="font-bold text-[#C68400]">#Jomvera</span>
                  </p>
                  <div className="mt-2.5 overflow-hidden rounded-2xl border border-neutral-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=700&q=80"
                      alt=""
                      className="h-36 w-full object-cover sm:h-40"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between pr-2 text-[11px] font-bold text-neutral-500">
                    <span className="inline-flex items-center gap-1 text-rose-600">
                      <Heart className="h-3.5 w-3.5 fill-rose-500" />
                      248
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3.5 w-3.5" />
                      42
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-600">
                      <Repeat2 className="h-3.5 w-3.5" />
                      31
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Share2 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Post Card 2 */}
            <div className="p-4">
              <div className="flex items-start gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=120&q=80"
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-full object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="truncate text-xs font-extrabold text-neutral-950">
                      Amaka Okafor
                    </span>
                    <MiniVerifiedTick />
                    <span className="truncate text-[10px] font-semibold text-neutral-500">
                      @amaka_ux · 38m
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-800">
                    Just landed a remote design internship I spotted on Jomvera
                    Opportunities! Check the feed today ✨
                  </p>
                  <div className="mt-2 flex items-center gap-4 text-[11px] font-bold text-neutral-500">
                    <span className="inline-flex items-center gap-1 text-rose-600">
                      <Heart className="h-3.5 w-3.5 fill-rose-500" />
                      194
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3.5 w-3.5" />
                      29
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Repeat2 className="h-3.5 w-3.5" />
                      18
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SCREENSHOT 2: Jomvera User Profile Page (Right Top) */}
        <div className="absolute -right-8 top-6 w-[310px] rotate-2 opacity-100 sm:right-4 sm:top-8 sm:w-[365px] lg:right-8 lg:top-8 lg:w-[405px]">
          <div className="overflow-hidden rounded-3xl border border-neutral-300/90 bg-white shadow-[0_24px_65px_rgba(10,10,10,0.16)]">
            {/* Profile Cover Banner */}
            <div className="relative h-28 w-full bg-neutral-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=800&q=80"
                alt=""
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-br from-neutral-950/50 via-transparent to-[#FCBC0C]/35" />
              <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded-full border border-white/25 bg-neutral-950/45 px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white backdrop-blur-xs">
                <MapPin className="h-2.5 w-2.5 text-[#FCBC0C]" />
                Campus profile
              </span>
            </div>

            {/* Profile Card Info */}
            <div className="px-4 pb-4">
              <div className="-mt-9 flex items-end justify-between gap-2">
                <div className="h-16 w-16 rounded-full border-[3px] border-white bg-white p-0.5 shadow-md">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80"
                    alt=""
                    className="h-full w-full rounded-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-1.5 pb-0.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-[10px] font-extrabold text-neutral-900">
                    <MessageCircle className="h-3 w-3" />
                    Message
                  </span>
                  <span className="rounded-full bg-neutral-950 px-3.5 py-1 text-[10px] font-extrabold text-[#FCBC0C]">
                    Follow
                  </span>
                </div>
              </div>

              <div className="mt-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-black text-neutral-950">
                    Zainab Bello
                  </span>
                  <MiniVerifiedTick />
                </div>
                <p className="text-[11px] font-semibold text-neutral-500">
                  @zainab_creates · UNILAG
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-700">
                  Visual storyteller, campus creator &amp; brand designer.
                  Sharing creative briefs, student gigs &amp; campus life.
                </p>
              </div>

              {/* Clickable-style Posts / Followers / Following Pills */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="rounded-full border border-neutral-200 bg-[#FAFAF8] px-2.5 py-1">
                  <strong className="font-black text-neutral-950">48</strong>{" "}
                  <span className="font-semibold text-neutral-500">Posts</span>
                </span>
                <span className="rounded-full border border-neutral-200 bg-[#FAFAF8] px-2.5 py-1">
                  <strong className="font-black text-neutral-950">1,420</strong>{" "}
                  <span className="font-semibold text-neutral-500">
                    Followers
                  </span>
                </span>
                <span className="rounded-full border border-neutral-200 bg-[#FAFAF8] px-2.5 py-1">
                  <strong className="font-black text-neutral-950">312</strong>{" "}
                  <span className="font-semibold text-neutral-500">
                    Following
                  </span>
                </span>
              </div>

              {/* Mini Profile Tabs */}
              <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-neutral-100 p-1 text-center text-[10px] font-extrabold">
                <span className="rounded-lg bg-neutral-950 py-1 text-[#FCBC0C]">
                  Posts
                </span>
                <span className="py-1 text-neutral-500">Media</span>
                <span className="py-1 text-neutral-500">Likes</span>
              </div>
            </div>
          </div>
        </div>

        {/* SCREENSHOT 3: Jomvera Direct Messages Between Users (Bottom-Right & Bottom-Left Mirror on Wide) */}
        <div className="absolute -right-4 bottom-4 w-[315px] -rotate-1 opacity-100 sm:right-6 sm:bottom-6 sm:w-[360px] lg:right-12 lg:bottom-8 lg:w-[390px]">
          <div className="overflow-hidden rounded-3xl border border-neutral-300/90 bg-white shadow-[0_24px_65px_rgba(10,10,10,0.16)]">
            {/* DM Header */}
            <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-950 px-4 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80"
                    alt=""
                    className="h-8 w-8 rounded-full object-cover ring-2 ring-[#FCBC0C]"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-neutral-950 bg-emerald-400" />
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-extrabold text-white">
                      Chidi Okonkwo
                    </span>
                    <MiniVerifiedTick />
                  </div>
                  <p className="text-[10px] font-semibold text-neutral-400">
                    @chidi_dev · Direct Messages
                  </p>
                </div>
              </div>
              <Sparkles className="h-4 w-4 text-[#FCBC0C]" />
            </div>

            {/* Chat Bubbles */}
            <div className="space-y-2.5 bg-[#FAFAF8] p-3.5 text-[11px] leading-relaxed">
              <div className="max-w-[82%] rounded-2xl rounded-tl-md border border-neutral-200 bg-white px-3 py-2 text-neutral-800 shadow-2xs">
                Hey! Saw your video on the FUTA feed — are you covering the
                Creator Meetup today?
                <span className="mt-1 block text-[9px] font-semibold text-neutral-400">
                  10:14 AM
                </span>
              </div>

              <div className="ml-auto max-w-[82%] rounded-2xl rounded-tr-md bg-neutral-950 px-3 py-2 text-white shadow-2xs">
                Yes!! Uploading clips and sharing the campus business plugs on
                Jomvera right after 🔥
                <span className="mt-1 block text-right text-[9px] font-semibold text-[#FCBC0C]">
                  10:15 AM · Seen
                </span>
              </div>

              <div className="max-w-[80%] rounded-2xl rounded-tl-md border border-neutral-200 bg-white px-3 py-2 text-neutral-800 shadow-2xs">
                Awesome, just followed your profile too! See you at the main
                auditorium 🙌
              </div>
            </div>

            {/* Composer Bar */}
            <div className="flex items-center gap-2 border-t border-neutral-200 bg-white px-3 py-2.5">
              <div className="flex-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3 py-1.5 text-[11px] text-neutral-400">
                Message @chidi_dev...
              </div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950">
                <Send className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </div>

        {/* SCREENSHOT 4 (Desktop Bottom-Left Accent): Mini Direct Messages + Campus Activity Card */}
        <div className="hidden lg:block lg:absolute lg:left-16 lg:bottom-8 lg:w-[345px] lg:rotate-1 lg:opacity-100">
          <div className="overflow-hidden rounded-3xl border border-neutral-300/90 bg-white p-3.5 shadow-[0_20px_55px_rgba(10,10,10,0.14)]">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-neutral-950">
                Direct Messages · Inbox
              </span>
              <span className="rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[9px] font-black text-neutral-950">
                2 New
              </span>
            </div>
            <div className="mt-2.5 space-y-2">
              <div className="flex items-center gap-2.5 rounded-2xl bg-[#FAFAF8] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&q=80"
                  alt=""
                  className="h-8 w-8 rounded-full object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-extrabold text-neutral-950">
                    Damilola Studio · @dami_shots
                  </p>
                  <p className="truncate text-[10px] text-neutral-500">
                    Sent the campus photoshoot gallery link 📸
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-2xl bg-[#FAFAF8] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=100&q=80"
                  alt=""
                  className="h-8 w-8 rounded-full object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-extrabold text-neutral-950">
                    Kemi Ade · @kemi_fuoye
                  </p>
                  <p className="truncate text-[10px] text-neutral-500">
                    Are you joining the scholarship webinar tonight?
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Adaptive Translucent Veil (No Blur): Keeps every screenshot vivid and sharp */}
      <div className="jomvera-auth-veil absolute inset-0 bg-gradient-to-b from-[#FAFAF8]/15 via-[#FAFAF8]/12 to-[#FAFAF8]/20" />
    </div>
  );
}
