import { useEffect, useRef, useState } from 'react';

const clock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });

function Logo() {
  return <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M6 22 4 28l8-3h9a9 9 0 0 0 0-18H11a9 9 0 0 0-5 15Z" fill="white" />
    <path d="M11 14h10m-10 5h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>;
}

export default function App() {
  const [name, setName] = useState('');
  const [user, setUser] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const socket = useRef(null);
  const feed = useRef(null);

  useEffect(() => () => socket.current?.close(), []);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [messages]);

  function join(event) {
    event.preventDefault();
    const username = name.trim();
    if (!username || socket.current) return;
    setConnecting(true);
    setError('');
    setMessages([]);
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(protocol + '//' + location.host + '/ws?username=' + encodeURIComponent(username));
    socket.current = ws;
    ws.onopen = () => {
      setConnecting(false);
      setUser(username);
    };
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setMessages((items) => [...items, data]);
    };
    ws.onclose = ({ code }) => {
      if (socket.current !== ws) return;
      socket.current = null;
      setUser('');
      setConnecting(false);
      if (code === 4001) setError('Имя уже занято. Выберите другое.');
      else if (code === 4000) setError('Введите корректное имя.');
      else setError('Соединение прервано. Войдите в чат снова.');
    };
  }

  function leave() {
    socket.current.close(1000);
    socket.current = null;
    setUser('');
    setDraft('');
    setMessages([]);
  }

  function send(event) {
    event.preventDefault();
    const ws = socket.current;
    if (!draft.trim() || ws?.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'message', username: user, text: draft.trim(), timestamp: new Date().toISOString() }));
    setDraft('');
  }

  if (!user) return (
    <main className="login">
      <Logo />
      <h1>Общий чат</h1>
      <p>Выберите имя, которое увидят участники.</p>
      <form onSubmit={join}>
        <label htmlFor="name">Ваше имя</label>
        <input id="name" autoFocus maxLength={30} placeholder="Например, Анна" value={name}
          disabled={connecting} onChange={(e) => setName(e.target.value)} />
        {error && <p role="alert">{error}</p>}
        <button disabled={!name.trim() || connecting}>{connecting ? 'Подключение…' : 'Войти в чат'}</button>
      </form>
    </main>
  );

  return (
    <main className="room">
      <header>
        <Logo />
        <div><h1>Общий чат</h1><span className="online">{user} · в сети</span></div>
        <button className="leave" onClick={leave}>Выйти</button>
      </header>
      <section ref={feed} role="log" aria-label="Сообщения">
        {!messages.length && <p className="empty">Здесь пока тихо. Напишите первое сообщение!</p>}
        {messages.map((item, index) => item.type === 'system'
          ? <p key={index} className="system">{item.text}</p>
          : <article key={index} className={item.username === user ? 'mine' : ''}>
              <b>{item.username}</b>
              <time dateTime={item.timestamp}>{clock.format(new Date(item.timestamp))}</time>
              <div>{item.text}</div>
            </article>
        )}
      </section>
      <form className="composer" onSubmit={send}>
        <input aria-label="Сообщение" autoFocus maxLength={2000} value={draft}
          placeholder="Напишите сообщение…" onChange={(e) => setDraft(e.target.value)} />
        <button disabled={!draft.trim()} aria-label="Отправить">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="m3 10 18-7-7 18-3-8-8-3Zm8 3L21 3" />
          </svg>
        </button>
      </form>
    </main>
  );
}
