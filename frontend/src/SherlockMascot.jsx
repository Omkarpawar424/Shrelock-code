import { useState } from "react";

function SherlockMascot() {
  const [open, setOpen] = useState(false);

  return (
    <div className="sherlock-container" onClick={() => setOpen(!open)}>
      <div className="speech-bubble">
        {open ? (
          <>
            🕵️ Try asking:
            <br />• Where is login implemented?
            <br />• Which file is most connected?
            <br />• Explain the payment flow
          </>
        ) : (
          <>Need help? I'm Sherlock!</>
        )}
      </div>
      <img src="/sherlock.png" alt="Sherlock mascot" className="sherlock-img" />
    </div>
  );
}

export default SherlockMascot;