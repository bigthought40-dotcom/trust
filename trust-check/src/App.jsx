import { Routes, Route, Link } from "react-router-dom";
import Layout, { Protected } from "./components/Layout";
import { Loading } from "./components/UI";
import { useAuth } from "./context/AuthContext";
import Home from "./pages/Home";
import Check from "./pages/Check";
import {
  Signup,
  Login,
  Verify,
  ForgotPassword,
  ResetPassword,
} from "./pages/AuthPages";
import { Quiz, QuizPlay, AttemptResult } from "./pages/Quiz";
import My from "./pages/My";
import { Board, BoardDetail, BoardEditor } from "./pages/Board";
import Admin from "./pages/Admin";
import Privacy from "./pages/Privacy";
export default function App() {
  const { loading } = useAuth();
  if (loading) return <Loading />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="check" element={<Check />} />
        <Route path="quiz" element={<Quiz />} />
        <Route path="quiz/play" element={<QuizPlay />} />
        <Route path="quiz/result" element={<AttemptResult />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="verify" element={<Verify />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route
          path="my"
          element={
            <Protected>
              <My />
            </Protected>
          }
        />
        <Route
          path="my/attempts/:id"
          element={
            <Protected>
              <AttemptResult />
            </Protected>
          }
        />
        <Route path="board" element={<Board />} />
        <Route
          path="board/new"
          element={
            <Protected>
              <BoardEditor />
            </Protected>
          }
        />
        <Route
          path="board/:id/edit"
          element={
            <Protected>
              <BoardEditor />
            </Protected>
          }
        />
        <Route path="board/:id" element={<BoardDetail />} />
        <Route
          path="admin"
          element={
            <Protected admin>
              <Admin />
            </Protected>
          }
        />
        <Route path="privacy" element={<Privacy />} />
        <Route
          path="*"
          element={
            <div className="container not-found">
              <h1>페이지를 찾을 수 없습니다.</h1>
              <p>주소를 확인하거나 홈에서 다시 시작해 주세요.</p>
              <Link className="button" to="/">
                홈으로 돌아가기
              </Link>
            </div>
          }
        />
      </Route>
    </Routes>
  );
}
