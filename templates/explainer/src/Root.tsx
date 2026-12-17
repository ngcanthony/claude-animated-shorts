import { benchCoverStory } from "./benchCoverStory";
import { keeperCoverSchoolStory, keeperCoverStory } from "./keeperCoverStory";
import { benchShortStory } from "./benchShortStory";
import { keeperShortStory } from "./keeperShortStory";
import React from "react";
import { Composition, registerRoot } from "remotion";
import { Explainer, storyFrames } from "./Explainer";
import { meadowDemoStory } from "./meadowDemo";
import { shouldersHookStory } from "./shouldersHookStory";
import { gymDayPromoStory } from "./gymDayPromoStory";
import { muscleGroupsStory } from "./muscleGroupsStory";
import { pushupStory } from "./pushupStory";
import { pushupCoverStory } from "./pushupCoverStory";
import { muscleGroupsCoverStory } from "./muscleGroupsCoverStory";
import { portraitDemoStory } from "./portraitDemoStory";
import type { Story } from "./types";

// Landscape matches the references (16:9); the vertical version reflows captions / HUD / figure for Reels, Shorts, TikTok.
const comp = (id: string, story: Story, vertical = false) => (
  <Composition key={id} id={id} component={Explainer} durationInFrames={storyFrames(story)} fps={30}
    width={vertical ? 1080 : 1920} height={vertical ? 1920 : 1080} defaultProps={{ story }} />
);

const Root: React.FC = () => (
  <>
    {comp("MeadowDemo", meadowDemoStory)}
    {comp("MeadowDemoVertical", meadowDemoStory, true)}
    {comp("ShouldersHook", shouldersHookStory)}
    {comp("ShouldersHookVertical", shouldersHookStory, true)}
    {comp("MuscleGroups", muscleGroupsStory)}
    {comp("MuscleGroupsVertical", muscleGroupsStory, true)}
    {comp("Pushup", pushupStory)}
    {comp("PushupVertical", pushupStory, true)}
    {comp("PushupCover", pushupCoverStory, true)}
    {comp("MuscleGroupsCover", muscleGroupsCoverStory, true)}
    {comp("PortraitDemo", portraitDemoStory, true)}
    {comp("BenchShort", benchShortStory, true)}
    {comp("BenchCover", benchCoverStory, true)}
    {comp("KeeperCover", keeperCoverStory, true)}
    {comp("KeeperCoverSchool", keeperCoverSchoolStory, true)}
    {comp("KeeperShort", keeperShortStory, true)}
    {comp("GymDayPromo", gymDayPromoStory)}
    {comp("GymDayPromoVertical", gymDayPromoStory, true)}
  </>
);
registerRoot(Root);
