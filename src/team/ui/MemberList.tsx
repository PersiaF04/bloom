import { layoutTeam, type TeamMemberIn, type TeamPlantIn } from '../../world/team/layout'
import { todayMinutes } from './today'

/** Members with the same banner colour as their district, plus today's focus minutes. */
export function MemberList({ members, plants, selfId, now }: { members: TeamMemberIn[]; plants: TeamPlantIn[]; selfId: string | null; now: number }) {
  const banner = new Map(layoutTeam(members, []).districts.map((d) => [d.memberId, d.banner]))
  return (
    <ul aria-label="Team members" className="flex flex-col gap-2">
      {members.map((m) => (
        <li key={m.id} className="flex items-center gap-3 rounded-m border-2 border-rule bg-white px-3 py-2">
          <span aria-hidden="true" className="h-6 w-4 rounded-s border-2 border-on-coin" style={{ background: banner.get(m.id) }} />
          <span className="flex-1 font-medium">{m.displayName}{m.id === selfId && ' (you)'}</span>
          <span className="font-display text-lg">{todayMinutes(plants, m.id, now)} min<span className="sr-only"> today</span></span>
        </li>
      ))}
    </ul>
  )
}
