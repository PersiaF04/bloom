/** Switches the island between your own garden and the shared team island. */
export function TeamToggle({ team, onChange }: { team: boolean; onChange: (team: boolean) => void }) {
  return (
    <button type="button" aria-pressed={team} onClick={() => onChange(!team)}
      className={`rounded-m border-3 border-on-coin px-4 py-2 font-display text-lg shadow-[0_4px_0_var(--color-on-coin)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--color-on-coin)] ${team ? 'bg-coin text-on-coin' : 'bg-panel text-ink'}`}>
      Team
    </button>
  )
}
