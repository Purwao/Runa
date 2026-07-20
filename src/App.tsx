import { HashRouter, Routes, Route } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { Home } from './pages/Home'


export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          {/* <Route path="/chat" element={<Chat />} /> */}
          {/* <Route path="/tasks" element={<Tasks />} /> */}
          {/* <Route path="/notes" element={<Notes />} /> */}
          {/* <Route path="/journal" element={<Journal />} /> */}
          {/* <Route path="/settings" element={<Settings />} /> */}
        </Route>
      </Routes>
    </HashRouter>
  )
}