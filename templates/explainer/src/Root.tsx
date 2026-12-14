import React from "react";
import { Composition, registerRoot } from "remotion";
import { Explainer, storyFrames } from "./Explainer";
import { demoStory } from "./demoStory";
import { benchStory } from "./benchStory";
import { inkBenchStory } from "./inkBenchStory";
import { plankStory } from "./plankStory";
import { shouldersStory } from "./shouldersStory";
import { shoulders2Story, shouldersHookCStory } from "./shoulders2Story";
import { RigSheet } from "./rig/Rig";
import { propsDemoStory } from "./Props";
import ink from "../public/ink/ink.json";
import { MUSCLE } from "./spec";
import type { FigureSpec, Story } from "./types";

// FigureDemo: framing presets (ecu/cu/waist/full + in-shot moves), callouts, glow fills, stage wash, camera track, captions.
const inkImg = (k: keyof typeof ink, o: Partial<Extract<FigureSpec, { kind: "image" }>> = {}): FigureSpec =>
  ({ kind: "image", src: ink[k].src, masks: ink[k].masks, aspect: ink[k].aspect, ...o });
const figureDemoStory: Story = {
  chapters: [{ label: "Side head", color: MUSCLE.sideDelt, from: 0 }, { label: "Rear head", color: MUSCLE.rearDelt, from: 240 }],
  hudFrom: 0,
  captions: [
    { words: [["THIS", 8], ["IS", 14], ["YOUR", 18], ["SIDE", 24, MUSCLE.sideDelt], ["HEAD", 30, MUSCLE.sideDelt]], out: 70 },
    { words: [["A", 300], ["LITTLE", 306], ["MORE", 314, "#2fd07e"], ["THAN", 322], ["LAST", 328], ["TIME", 334]], out: 372, pos: "top" },
  ],
  shots: [
    { id: "ecu_side", dur: 120, figures: [inkImg("shoulder_34", { frame: "ecu", focus: "sideDelt", focusAt: [0.42, 0.52], frameTo: "cu", frameAt: 70, frameDur: 18,
        callouts: [{ at: 12, mask: "sideDelt", text: "Side head" }, { at: 40, mask: "frontDelt", text: "Front head" }] })] },
    { id: "front_waist", dur: 120, in: "whip", punch: [50], figures: [inkImg("front", { frame: "waist",
        callouts: [{ at: 10, mask: "frontDelt", text: "Front", blob: 0, side: "left" }, { at: 30, mask: "chest", text: "Chest" }] })],
      overlays: [{ type: "pill", at: 70, text: "Too small", tone: "bad", x: 0.8, y: 0.2 }] },
    { id: "rear_cu", dur: 120, in: "whip", figures: [inkImg("facepull_end", { frame: "cu", focus: "rearDelt", focusAt: [0.5, 0.45],
        alt: { src: ink.facepull_start.src, masks: ink.facepull_start.masks }, swap: 30,
        callouts: [{ at: 10, mask: "rearDelt", text: "Rear head" }] })] },
    { id: "lat_waist", dur: 120, in: "cut", figures: [inkImg("lat_bottom", { frame: "waist",
        alt: { src: ink.lat_top.src, masks: ink.lat_top.masks }, swap: 24,
        highlights: [{ muscle: "sideDelt", at: 6, pulse: 30 }], callouts: [{ at: 20, mask: "sideDelt", text: "Out to the walls" }] })],
      overlays: [{ type: "title", at: 60, out: 120, text: "The rule", kicker: "Part 3" }] },
  ],
};

// Landscape matches the references (16:9); the vertical version reflows captions/HUD/figure for Reels/Shorts/TikTok.
const Root: React.FC = () => (
  <>
    <Composition id="Explainer" component={Explainer} durationInFrames={storyFrames(demoStory)} fps={30} width={1920} height={1080} defaultProps={{ story: demoStory }} />
    <Composition id="ExplainerVertical" component={Explainer} durationInFrames={storyFrames(demoStory)} fps={30} width={1080} height={1920} defaultProps={{ story: demoStory }} />
    <Composition id="BenchSample" component={Explainer} durationInFrames={storyFrames(benchStory)} fps={30} width={1920} height={1080} defaultProps={{ story: benchStory }} />
    <Composition id="BenchSampleVertical" component={Explainer} durationInFrames={storyFrames(benchStory)} fps={30} width={1080} height={1920} defaultProps={{ story: benchStory }} />
    <Composition id="BenchInk" component={Explainer} durationInFrames={storyFrames(inkBenchStory)} fps={30} width={1920} height={1080} defaultProps={{ story: inkBenchStory }} />
    <Composition id="PlankFixes" component={Explainer} durationInFrames={storyFrames(plankStory)} fps={30} width={1920} height={1080} defaultProps={{ story: plankStory }} />
    <Composition id="Shoulders" component={Explainer} durationInFrames={storyFrames(shouldersStory)} fps={30} width={1920} height={1080} defaultProps={{ story: shouldersStory }} />
    <Composition id="Shoulders2" component={Explainer} durationInFrames={storyFrames(shoulders2Story)} fps={30} width={1920} height={1080} defaultProps={{ story: shoulders2Story }} />
    <Composition id="ShouldersHookC" component={Explainer} durationInFrames={storyFrames(shouldersHookCStory)} fps={30} width={1920} height={1080} defaultProps={{ story: shouldersHookCStory }} />
    <Composition id="PropsDemo" component={Explainer} durationInFrames={storyFrames(propsDemoStory)} fps={30} width={1920} height={1080} defaultProps={{ story: propsDemoStory }} />
    <Composition id="FigureDemo" component={Explainer} durationInFrames={storyFrames(figureDemoStory)} fps={30} width={1920} height={1080} defaultProps={{ story: figureDemoStory }} />
    <Composition id="RigSheet" component={RigSheet} durationInFrames={180} fps={30} width={1920} height={1080} defaultProps={{ palette: "color" as const }} />
  </>
);
registerRoot(Root);
