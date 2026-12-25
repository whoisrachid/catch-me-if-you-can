import { useEffect } from 'react';
import { useStore } from '../core/store';
import { Board, Hud } from './Hud';
import { Credits, Join, LobbyView, Look, Menu, Pause, Results, SettingsView, Solo, decorate } from './Menus';

export function App() {
  const s = useStore((x) => x.screen), t = useStore((x) => x.toasts), paused = useStore((x) => x.paused), board = useStore((x) => x.board), cfg = useStore((x) => x.settingsOpen), res = useStore((x) => x.result), off = useStore((x) => x.offline), hasHud = useStore((x) => !!x.hud?.me), touch = useStore((x) => x.touch), credits = useStore((x) => x.credits);
  useEffect(decorate, [touch]); const last = t[t.length - 1];
  return <>{s === 'menu' && <Menu />}{s === 'solo' && <Solo />}{s === 'join' && <Join />}{s === 'look' && <Look />}{s === 'lobby' && <LobbyView />}{s === 'game' && !res && <Hud />}{s === 'game' && !res && board && !paused && <Board />}{s === 'game' && paused && !res && !cfg && <Pause />}{s === 'game' && res && hasHud && <Results />}{cfg && <SettingsView />}{credits && <Credits />}
    {off && <div className="modal above"><div className="sheet"><h1>Connexion perdue</h1><p className="lead">On te reconnecte. Un bot garde ta place.</p></div></div>}{s !== 'game' && last && <div className="msg float" role="status">{last.text}</div>}</>;
}
