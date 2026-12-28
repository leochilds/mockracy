import { AGGRIEVED, FEUD, PATIENCE, avg, badBlood, clanMembers, clanPeople, clansBySize, marriageTies, person, type GameState } from '../sim';
import { when } from './text';

interface Props {
  state: GameState;
  /** The clan picked out among the people, if any. */
  focus: number | null;
  onFocus(id: number | null): void;
  onSelect(person: number): void;
}

const meter = (value: number, label: string, cls: string) => (
  <span className="clan-meter" role="img" aria-label={`${label} ${Math.round(value)} of 100`}>
    <span className={cls} style={{ width: `${Math.min(100, value)}%` }} />
  </span>
);

/** The clans of a village: who they are, who speaks for them, and what they hold against the government and each other. */
export function ClanPanel({ state, focus, onFocus, onSelect }: Props) {
  if (!state.clans.length) return null;
  const clans = clansBySize(state);
  const leaderClan = person(state, state.leaderId)?.clan;
  const outside = state.people.filter((p) => p.clan == null).length;
  const shown = clans.find((c) => c.id === focus);
  return (
    <div className="card clans" aria-label="The clans">
      <h2>The clans</h2>
      <p className="small muted">
        People stand with their kin. A clan remembers what your government does to its members, and what the other clans do. Pick a clan to see its people below.
      </p>
      <table className="clan-table">
        <thead>
          <tr>
            <th scope="col">Clan</th>
            <th scope="col" className="num">People</th>
            <th scope="col">Speaks for it</th>
            <th scope="col" className="num">Approval</th>
            <th scope="col" className="num">Wealth each</th>
            <th scope="col">Grievance</th>
          </tr>
        </thead>
        <tbody>
          {clans.map((c) => {
            const head = person(state, c.headId);
            const grown = clanMembers(state, c.id);
            return (
              <tr key={c.id} className={c.id === focus ? 'clan-picked' : undefined}>
                <th scope="row">
                  <button type="button" className="link" aria-pressed={c.id === focus} onClick={() => onFocus(c.id === focus ? null : c.id)}>{c.name}</button>
                  {c.id === leaderClan && <span className="clan-tag">The leader’s clan</span>}
                </th>
                <td className="num">{clanPeople(state, c.id).length}</td>
                <td>{head ? <button type="button" className="link" onClick={() => onSelect(head.id)}>{head.name}</button> : 'Nobody yet'}</td>
                <td className="num">{Math.round(avg(grown.map((p) => p.approval)))}</td>
                <td className="num">{(Math.round(avg(grown.map((p) => p.wealth)) * 10) / 10).toFixed(1)}</td>
                <td>
                  {meter(c.grievance, 'Grievance', c.grievance >= AGGRIEVED ? 'clan-meter-bad' : 'clan-meter-fill')}
                  <span className="clan-value">{Math.round(c.grievance)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {outside > 0 && <p className="small muted">{outside} {outside === 1 ? 'person belongs' : 'people belong'} to no clan: newcomers, slaves, and members with no kin here. Thirty members without a clan found one of their own.</p>}
      {shown && (
        <div className="clan-detail" aria-live="polite">
          <h3>{shown.name}</h3>
          <p className="small">
            {clanMembers(state, shown.id).length} grown members and {clanPeople(state, shown.id).length - clanMembers(state, shown.id).length} children.
            {shown.id === leaderClan ? ' The leader is one of them, which its members count in your favour.' : ''}
          </p>
          <h4>What it holds against your government</h4>
          {shown.wrongs.length ? (
            <ul className="clan-list">
              {shown.wrongs.map((w) => (
                <li key={w.text}>{w.text[0].toUpperCase() + w.text.slice(1)} <span className="muted">({when(w.quarter).toLowerCase()})</span></li>
              ))}
            </ul>
          ) : (
            <p className="small muted">Nothing.</p>
          )}
          {shown.sore > 0 && (
            <p className="small clan-warning">
              Aggrieved for {shown.sore} {shown.sore === 1 ? 'season' : 'seasons'}. After {PATIENCE} a clan acts: a bold one backs a challenger against you, a cautious one leaves with all its people.
            </p>
          )}
          <p className="small muted">Each point of grievance takes a quarter of a point from what every member thinks of you. It fades by one every two seasons if nothing adds to it.</p>
          <h4>How it stands with the other clans</h4>
          <ul className="clan-list">
            {clans.filter((o) => o.id !== shown.id).map((o) => {
              const blood = badBlood(state, shown.id, o.id);
              const ties = marriageTies(state, shown.id, o.id);
              return (
                <li key={o.id}>
                  <strong>{o.name}:</strong> {blood >= FEUD ? `a feud (bad blood ${Math.round(blood)})` : blood > 0 ? `bad blood ${Math.round(blood)}` : 'no bad blood'}, {ties === 0 ? 'no marriages between them' : `${ties} ${ties === 1 ? 'marriage' : 'marriages'} between them`}.
                </li>
              );
            })}
          </ul>
          <p className="small muted">A blow struck across clans adds 3 to the bad blood between them and a killing 15. At {FEUD} it is a feud. A marriage between two clans takes 6 off.</p>
        </div>
      )}
    </div>
  );
}
