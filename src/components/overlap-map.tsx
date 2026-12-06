"use client";
import { motion } from "motion/react";
import type { Match, UserProfile } from "@/lib/types";

/**
 * Venn "Overlap Map": you on the left, the founder on the right, what you share in the middle.
 * The intersection is the only thing the email is allowed to lead with.
 */
export function OverlapMap({ match, user }: { match: Match; user: UserProfile }) {
  const shared = match.reasons.filter((r) => r.kind !== "hiring" && r.kind !== "stage").slice(0, 4);
  const f = match.founder;
  const sharedText = shared.map((r) => r.label.replace(/^Both /, "").replace(/^Both ex-/, "ex-"));
  const userOnly = [
    ...user.education.map((e) => e.school),
    ...user.experience.map((r) => r.company),
    ...user.skills.slice(0, 2),
  ]
    .filter((x) => !sharedText.some((s) => s.includes(x)))
    .slice(0, 3);
  const founderOnly = [...f.education.map((e) => e.school), ...f.experience.map((r) => r.company), match.startup.name]
    .filter((x) => !sharedText.some((s) => s.includes(x)))
    .slice(0, 3);

  const W = 520;
  const H = 230;
  const R = 104;
  const cx1 = W / 2 - 62;
  const cx2 = W / 2 + 62;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <defs>
          <clipPath id="om-left">
            <circle cx={cx1} cy={H / 2} r={R} />
          </clipPath>
        </defs>
        <motion.g initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 90, damping: 16 }}>
          <circle cx={cx1} cy={H / 2} r={R} fill="var(--blue-soft)" fillOpacity={0.55} stroke="var(--blue)" strokeOpacity={0.5} />
        </motion.g>
        <motion.g initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 90, damping: 16 }}>
          <circle cx={cx2} cy={H / 2} r={R} fill="var(--accent-soft)" fillOpacity={0.55} stroke="var(--accent)" strokeOpacity={0.5} />
        </motion.g>
        <motion.circle
          cx={cx2}
          cy={H / 2}
          r={R}
          clipPath="url(#om-left)"
          fill="var(--accent)"
          initial={{ opacity: 0 }}
          animate={{ opacity: shared.length ? 0.16 + Math.min(0.3, shared.length * 0.08) : 0.04 }}
          transition={{ delay: 0.35, duration: 0.6 }}
        />
        <text x={cx1 - 58} y={30} className="fill-[var(--blue)] font-mono" fontSize="10" letterSpacing="1.5">
          YOU
        </text>
        <text x={cx2 + 22} y={30} className="fill-[var(--accent)] font-mono" fontSize="10" letterSpacing="1.5">
          {f.name.split(" ")[0].toUpperCase()}
        </text>
        {userOnly.map((t, i) => (
          <motion.text key={t} x={cx1 - 70} y={H / 2 - 22 + i * 22} textAnchor="middle" fontSize="11.5" className="fill-[var(--ink-2)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * 0.05 }}>
            {trunc(t, 16)}
          </motion.text>
        ))}
        {founderOnly.map((t, i) => (
          <motion.text key={t} x={cx2 + 70} y={H / 2 - 22 + i * 22} textAnchor="middle" fontSize="11.5" className="fill-[var(--ink-2)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * 0.05 }}>
            {trunc(t, 16)}
          </motion.text>
        ))}
        {shared.length === 0 ? (
          <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fontSize="11" className="fill-[var(--ink-3)]">
            no direct overlap
          </text>
        ) : (
          shared.map((r, i) => (
            <motion.text
              key={r.label}
              x={W / 2}
              y={H / 2 - ((shared.length - 1) * 21) / 2 + i * 21 + 4}
              textAnchor="middle"
              fontSize="12.5"
              fontWeight={600}
              className="fill-[var(--ink)]"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.55 + i * 0.12, type: "spring" }}
              style={{ transformOrigin: `${W / 2}px ${H / 2}px` }}
            >
              {trunc(r.label.replace(/^Both /, ""), 15)}
            </motion.text>
          ))
        )}
      </svg>
    </div>
  );
}

const trunc = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
