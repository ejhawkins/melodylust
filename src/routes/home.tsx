// The Editorial Home: the flagship surface and the reference for the house style every other room inherits.
// Five acts — masthead, lead runway story, Shop the Sound, the story grid, the passage to the Listening Room —
// with the reader's tools (Stylust, the Want List, Style Notes) on a desk between the grid and the passage.
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { StyleSearch } from "@/components/StyleSearch";
import { FashionMusicSearch } from "@/components/FashionMusicSearch";
import { StyleProfileQuiz } from "@/components/StyleProfileQuiz";
import { StylingNotes } from "@/components/StylingNotes";
import { SAMPLE_STYLE_NOTES, SAMPLE_WISH } from "@/lib/featured-note";
import { StoryDialog } from "@/components/StoryDialog";
import { Wishlist } from "@/components/Wishlist";
import { EditorialPlayer, PlayerDock } from "@/components/editorial/EditorialPlayer";
import { ActLeadStory, ActMasthead, ActPassage, ActShopTheSound, ActStoryGrid } from "@/components/editorial/EditorialActs";
import { RecordStack } from "@/components/editorial/RecordStack";
import { RunwayRadio } from "@/components/editorial/RunwayRadio";
import { playlist, stories, type Story } from "@/data/home";
import { useStyleProfile } from "@/lib/use-style-profile";
import { analyticsEnabled, denyGoogleAnalytics, loadGoogleAnalytics, readAnalyticsConsent, saveAnalyticsConsent, type AnalyticsConsent as AnalyticsChoice } from "@/lib/analytics";
import logoImage from "@/assets/melody-lust-logo.png";

export const Route = createFileRoute("/home")({
  head: () => ({ meta: [
    { title: "Melodylust — The Fashion & Sound Compendium" },
    { name: "description", content: "Runway stories told through their soundtracks: the lead show, the wardrobe tuned to a record, and the runway tracks to play while you read." },
    { property: "og:title", content: "Melodylust — The Fashion & Sound Compendium" },
    { property: "og:description", content: "Runway stories told through their soundtracks, with the wardrobe tuned to the record." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: EditorialHome,
});

function EditorialHome() {
  const [article, setArticle] = useState<Story | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [quiz, setQuiz] = useState(false);
  const { profile, save, clear } = useStyleProfile();

  // The Zine's share link was "/#reading-room" before the Listening Room moved. Only the browser sees what follows a "#", so it's sent on from here.
  const navigate = useNavigate();
  useEffect(() => { if (window.location.hash === "#reading-room") void navigate({ to: "/listening-room", hash: "reading-room", replace: true }); }, [navigate]);

  // Analytics waits for a yes; the question is a 28px ticker above the dock rather than a floating card.
  const [analytics, setAnalytics] = useState<AnalyticsChoice>("granted");
  useEffect(() => {
    const saved = readAnalyticsConsent();
    setAnalytics(saved);
    if (saved === "granted") loadGoogleAnalytics();
  }, []);
  const chooseAnalytics = (value: "granted" | "denied") => {
    saveAnalyticsConsent(value);
    setAnalytics(value);
    if (value === "granted") loadGoogleAnalytics(); else denyGoogleAnalytics();
  };
  const asking = analyticsEnabled() && analytics === "ask";

  return <EditorialPlayer>
    <main className="eh" data-ticker={asking}>
      <ActMasthead onSearch={() => setFindOpen(o => !o)} searchOpen={findOpen} onRead={setArticle} />
      <RecordStack />
      <ActLeadStory onRead={setArticle} />
      <ActShopTheSound />
      <ActStoryGrid onRead={setArticle} />
      <RunwayRadio />
      <div className="eh-desk-tools">
        <StyleSearch profile={profile} onEditProfile={() => setQuiz(true)} onRead={setArticle} />
        <Wishlist sample={SAMPLE_WISH} posters />
        <StylingNotes samples={SAMPLE_STYLE_NOTES} onRead={setArticle} />
      </div>
      <ActPassage />
      <footer className="eh-footer">
        <a href="/listening-room" aria-label="Melodylust, the Listening Room"><img src={logoImage} alt="" width={448} height={209} className="eh-footer-mark" /></a>
        {analyticsEnabled() && <button type="button" className="eh-link eh-quiet" onClick={() => setAnalytics("ask")}>Analytics settings</button>}
        <span className="eh-caption">Independent in style. Always. © 2026 Melodylust</span>
      </footer>
    </main>
    {asking && <div className="eh-ticker" role="region" aria-label="Reader analytics">
      <span>May we count this visit? Google and Vercel Analytics, ad features off.</span>
      <button type="button" className="eh-link" onClick={() => chooseAnalytics("granted")}>Allow</button>
      <button type="button" className="eh-link" onClick={() => chooseAnalytics("denied")}>No thanks</button>
    </div>}
    <PlayerDock />
    <FashionMusicSearch open={findOpen} onOpenChange={setFindOpen} playlist={playlist.tracks} />
    <StoryDialog story={article} onClose={() => setArticle(null)} />
    <StyleProfileQuiz tone="home" open={quiz} onOpenChange={setQuiz} profile={profile} onSave={save} onClear={clear}
      onRead={id => { setQuiz(false); setArticle(stories.find(s => s.id === id) ?? null); }} />
  </EditorialPlayer>;
}
