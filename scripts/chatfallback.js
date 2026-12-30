// Alt1's Chatbox.find() rejects the input-line bubble when the "Press Enter to Chat" label
// after it doesn't match its fixed-size template, which fails on clients that render the
// label larger. This builds the box from the corner buttons and bubble alone, mirroring
// find(). Templates in assets/chatbox are copied from the alt1 npm package (0.1.3).
let chatFallbackTemplates = null;
(async () => {
  const names = ["minusbutton", "plusbutton", "filterbutton", "chatbubble", "gameall", "gamefilter", "gameoff"];
  const imgs = {};
  for (const name of names) {
    imgs[name] = await A1lib.ImageDetect.imageDataFromUrl(`./assets/chatbox/${name}.png`);
  }
  chatFallbackTemplates = imgs;
})().catch(e => console.log("Chat fallback templates failed to load: " + e.message));

function findChatFallback(reader) {
  const imgs = chatFallbackTemplates;
  if (!imgs) {
    return null;
  }
  const img = A1lib.captureHoldFullRs();
  if (!img) {
    return null;
  }

  // Offsets match Chatbox.find() so the resulting rect is identical.
  const toprights = [];
  img.findSubimage(imgs.plusbutton).forEach(loc => toprights.push({ x: loc.x + 5, y: loc.y + 21, type: "hidden" }));
  img.findSubimage(imgs.filterbutton).forEach(loc => toprights.push({ x: loc.x + 19, y: loc.y + 19, type: "hidden" }));
  img.findSubimage(imgs.minusbutton).forEach(loc => toprights.push({ x: loc.x + 5, y: loc.y + 21, type: "full" }));
  const bubbles = img.findSubimage(imgs.chatbubble);

  const boxes = [];
  for (const tr of toprights) {
    // Quickchat messages also show a bubble, so take the lowest bubble under this corner
    // that isn't separated from it by another chatbox's corner.
    const candidates = bubbles.filter(b =>
      b.x < tr.x && b.y > tr.y &&
      !toprights.some(o => o !== tr && o.y > tr.y && o.y < b.y && b.x < o.x));
    if (candidates.length == 0) {
      continue;
    }
    const bubble = candidates.reduce((a, b) => (b.y > a.y ? b : a));
    const botleft = { x: bubble.x, y: bubble.y - 1, type: "main" };
    const box = {
      timestamp: false,
      type: "main",
      leftfound: false,
      topright: tr,
      botleft: botleft,
      rect: new A1lib.Rect(botleft.x, tr.y, tr.x - botleft.x, botleft.y - tr.y),
      line0x: 0,
      line0y: 0
    };
    if (boxes.some(q => q.rect.overlaps(box.rect))) {
      continue;
    }

    // The bubble sits right of the player name; extend the rect left to the chat's real
    // edge using the "Game" filter button, as find() does, or timestamps get cut off.
    if (tr.type == "full") {
      const sx = Math.max(0, box.rect.x - 300);
      let pos = [];
      for (const name of ["gameall", "gamefilter", "gameoff"]) {
        pos = img.findSubimage(imgs[name], sx, box.rect.y - 22, 310, 16);
        if (pos.length != 0) {
          break;
        }
      }
      if (pos.length != 0) {
        box.leftfound = true;
        const d = box.rect.x - pos[0].x + 2;
        box.rect.x -= d;
        box.rect.width += d;
      }
    }
    box.line0y = box.rect.height - 12;
    boxes.push(box);
  }

  if (boxes.length == 0) {
    return null;
  }
  console.log("Chatbox found via fallback detection.");
  reader.pos = { mainbox: boxes[0], boxes: boxes };
  return reader.pos;
}
