import { HashRouter, Routes, Route } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { Home } from './pages/Home'
import { Calendar } from './pages/Calendar'
import { Note } from './pages/Note'
import { Task } from './pages/Task'
import { Chat } from './pages/Chat'


export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/task" element={<Task />} />
          <Route path="/note" element={<Note />} />
          {/* <Route path="/journal" element={<Journal />} /> */}
          {/* <Route path="/settings" element={<Settings />} /> */}
        </Route>
      </Routes>
    </HashRouter>
  )
}