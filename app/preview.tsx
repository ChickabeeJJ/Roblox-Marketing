"use client";
import { useState } from "react";
/** Working miniature of the review step. Sample content only; nothing is sent. */
export default function Preview() {
  const [ok, setOk] = useState(false);
  return <div className="pv" role="group" aria-label="Sample of the review screen">
    <div className="pv-bar"><b>Posts</b><span>Sample, not a real post</span></div>
    <ul className="pv-team"><li>Research <i>Done</i></li><li>Plan <i>Done</i></li><li>Write <i>Done</i></li><li>Check <i>Done</i></li></ul>
    <div className="pv-post">
      <p className="pv-meta"><b>Dev log, Bluesky</b><span>Thu 5:00 PM</span></p>
      <p>We rebuilt floor three after watching where players kept falling. The jumps are still hard. The camera isn’t.</p>
      <p className="pv-check">Passed: matches your update notes</p>
      <button className="cta" aria-pressed={ok} onClick={() => setOk(!ok)}>{ok ? "Approved, tap to undo" : "Approve"}</button>
      <p className="pv-status" aria-live="polite">{ok ? "Scheduled for Thursday at 5:00 PM." : "Waiting for you. It won’t go out until you approve it."}</p>
    </div>
  </div>;
}
