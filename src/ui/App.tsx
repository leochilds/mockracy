import { Dashboard } from './Dashboard';
import { StartScreen } from './StartScreen';
import { useGame } from './store';
import { TipLayer } from './Tip';

export function App() {
  const game = useGame();
  return <TipLayer>{game.state.phase === 'chooseGovernance' ? <StartScreen game={game} /> : <Dashboard game={game} />}</TipLayer>;
}
