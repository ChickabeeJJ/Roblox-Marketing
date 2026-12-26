import Dashboard from "./dashboard";
import Login from "./login";
import { signedIn } from "../lib/view.ts";
export const dynamic = "force-dynamic";
export default async function Page() { return (await signedIn()) ? <Dashboard /> : <Login />; }
