import {createRoot} from "react-dom/client";
import {LoaderCircle,MountainSnow,CloudCheck} from "lucide-react";
import Tracker from "./tracker";
import {useStorage} from "../lib/connection";
import "./globals.css";
import {ThemeToggle} from "./theme";

function App(){
 const {storage,user,phase,error,connecting,login,logout,refresh}=useStorage();
 if(storage)return <Tracker key={storage.user.uid} storage={storage}/>;
 const pending=phase==="loading"||connecting;
 return <main className="entry">
  <section className="welcome">
   <div className="landscape">
    <div className="spread">
     <div className="brand flex"><span><MountainSnow/></span>Daymark</div>
     <ThemeToggle/>
    </div>
    <h1>One goal.<br/>One step at a time.</h1>
   </div>
   <div className="access">
    <h2>Open your goals</h2>
    <p>Sign in with the same Google account on each device to pick up where you left off.</p>
    {error&&<p role="alert" className="warning">{error}</p>}
    {phase==="error"&&!error&&<p role="alert" className="warning">The connection is taking longer than expected. Try again.</p>}
    {pending?<button className="primary flex" disabled><LoaderCircle className="spin" size={18}/>{connecting?"Waiting for Google…":"Opening Daymark…"}</button>:
     user?<><button className="primary" onClick={refresh}>Retry connection</button><button className="textbtn" onClick={()=>void logout()}>Use another Google account</button></>:
     <button className="primary" onClick={()=>void login()}>Sign in with Google</button>}
    <small className="flex"><CloudCheck size={17}/>Progress syncs with Firebase</small>
   </div>
  </section>
 </main>
}
createRoot(document.getElementById("root")!).render(<App/>);
