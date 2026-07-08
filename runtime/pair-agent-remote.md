# Pair Agent Remote Flow

Use this when Step 3 selects "Different machine".

1. Detect ngrok:
   ```bash
   which ngrok 2>/dev/null && echo "NGROK_INSTALLED" || echo "NGROK_NOT_INSTALLED"
   ngrok config check 2>/dev/null && echo "NGROK_AUTHED" || echo "NGROK_NOT_AUTHED"
   ```
2. If ngrok is installed and authed, run:
   ```bash
   $B pair-agent --client TARGET_HOST
   ```
   For trusted agents that need JS/cookies/storage, use:
   ```bash
   $B pair-agent --admin --client TARGET_HOST
   ```
3. Output the full instruction block printed between the delimiter lines verbatim inside a markdown code block. Do not summarize, omit, or say "here's the output"; the user must copy-paste the whole block. Then say: `Copy the block above and paste it into your other agent's chat. The setup key expires in 5 minutes.`
4. If ngrok is installed but not authed, stop and tell the user:
   1. Go to `https://dashboard.ngrok.com/get-started/your-authtoken`
   2. Copy the auth token
   3. Come back here and you will run `ngrok config add-authtoken THEIR_TOKEN`
   After they provide it, run the auth command and retry `$B pair-agent --client TARGET_HOST`.
5. If ngrok is not installed, stop and tell the user remote pairing needs ngrok. Give install options: macOS `brew install ngrok`; Linux `snap install ngrok` or download from `https://ngrok.com/download`; then `ngrok config add-authtoken YOUR_TOKEN` from the authtoken page. Ask them to re-run `/pair-agent` after install/auth.
