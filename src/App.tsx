import { HashRouter, Routes, Route } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { Home } from './pages/Home'
import { Calendar } from './pages/Calendar'
// import { Note } from './pages/Note'
import { Task } from './pages/Task'
import { Chat } from './pages/Chat'
import { Journal } from './pages/Journal'
import { PeopleBoard } from './pages/PeopleBoard'


export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/tasks" element={<Task />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/people" element={<PeopleBoard />} />
          {/* <Route path="/settings" element={<Settings />} /> */}
        </Route>
      </Routes>
    </HashRouter>
  )
}
