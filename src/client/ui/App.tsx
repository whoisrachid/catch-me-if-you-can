import { useEffect, useState } from 'react';
import { useStore } from '../core/store';
import { onView, setGameView, view } from '../core/view';
import { Board, Hud } from './Hud';
import { decor } from '../actions';
import { GareView } from './GareHud';
import { Tombola } from './Tombola';
import { CodeBox, Missions, Shop, SkinView } from './Shop';
import { Credits, Join, Look, Menu, Pause, Results, SettingsView, Solo, Turn, decorate } from './Menus';

export function App() {
  const s = useStore((x) => x.screen), t = useStore((x) => x.toasts), paused = useStore((x) => x.paused), board = useStore((x) => x.board), cfg = useStore((x) => x.settingsOpen), res = useStore((x) => x.result), off = useStore((x) => x.offline), hasHud = useStore((x) => !!x.hud?.me), touch = useStore((x) => x.touch), credits = useStore((x) => x.credits), codeOpen = useStore((x) => x.codeOpen);
  const [, redraw] = useState(0); useEffect(() => onView(() => redraw((n) => n + 1)), []); useEffect(() => { setGameView(s === 'game' || s === 'lobby'); decor(s); }, [s]); useEffect(decorate, [touch]); const turn = ((s === 'game' && !res) || s === 'lobby') && view.tall && !view.side; const last = t[t.length - 1];
  return <>{s === 'menu' && <Menu />}{s === 'solo' && <Solo />}{s === 'join' && <Join />}{s === 'look' && <Look />}{s === 'shop' && <Shop />}{s === 'skin' && <SkinView />}{s === 'missions' && <Missions />}{s === 'tombola' && <Tombola />}{s === 'lobby' && <GareView />}{s === 'game' && !res && <Hud />}{s === 'game' && !res && board && !paused && <Board />}{s === 'game' && paused && !res && !cfg && <Pause />}{s === 'game' && res && hasHud && <Results />}{turn && <Turn />}{cfg && <SettingsView />}{credits && <Credits />}{codeOpen && <CodeBox />}
    {off && <div className="modal above"><div className="sheet"><h1>Connexion perdue</h1><p className="lead">On te reconnecte. Un bot garde ta place.</p></div></div>}{s !== 'game' && s !== 'lobby' && last && <div className="msg float" role="status">{last.text}</div>}</>;
}
