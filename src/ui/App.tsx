import { Dashboard } from './Dashboard';
import { StartScreen } from './StartScreen';
import { useGame } from './store';
import { TipLayer } from './Tip';
import { VillageChoice } from './VillageChoice';

export function App() {
  const game = useGame();
  return <TipLayer>{game.state.phase !== 'chooseGovernance' ? <Dashboard game={game} /> : game.state.era === 'village' ? <VillageChoice game={game} /> : <StartScreen game={game} />}</TipLayer>;
}
