import { Client, LocalAuth } from "whatsapp-web.js";
import qrcode from "qrcode-terminal";
import fetch from "node-fetch";
import schedule from "node-schedule";

const GROUP_ID = "123456789-123456@g.us"; // להחליף ב-ID האמיתי
const CITY = "Tel Aviv";

const client = new Client({
  authStrategy: new LocalAuth()
});

client.on("qr", qr => {
  qrcode.generate(qr, { small: true });
});

client.on("ready", () => {
  console.log("✅ בוט מחובר לוואטסאפ");
  refreshShabbatSchedule(); // להריץ גם מיד בהפעלה
  // רענון שבועי קבוע – כל חמישי ב-12:00 בצהריים
  schedule.scheduleJob("0 12 * * 4", () => {
    refreshShabbatSchedule();
  });
});

client.initialize();

// -------------------
// זמני שבת מ-Hebcal
// -------------------
async function getShabbatTimes(city) {
  const url = `https://www.hebcal.com/shabbat?cfg=json&city=${encodeURIComponent(city)}&M=on&leyning=off`;
  const res = await fetch(url);
  const data = await res.json();

  const candleLighting = data.items.find(i => i.category === "candles");
  const havdalah = data.items.find(i => i.category === "havdalah");

  return {
    candleLighting: new Date(candleLighting.date),
    havdalah: new Date(havdalah.date)
  };
}

// -------------------
// תזמון
// -------------------
async function refreshShabbatSchedule() {
  const { candleLighting, havdalah } = await getShabbatTimes(CITY);

  console.log("📅 כניסת שבת:", candleLighting);
  console.log("📅 צאת שבת:", havdalah);

  // מבטל תזמונים קודמים (אם היו)
  Object.values(schedule.scheduledJobs).forEach(job => job.cancel());

  // נעילה לפני שבת (15 דק קודם)
  const lockTime = new Date(candleLighting.getTime() - 15 * 60000);
  schedule.scheduleJob(lockTime, async () => {
    await lockGroup();
  });

  // פתיחה בצאת שבת
  schedule.scheduleJob(havdalah, async () => {
    await unlockGroup();
  });

  console.log("⏰ תזמונים עודכנו לשבת הקרובה");
}

// -------------------
// פעולות קבוצה
// -------------------
async function lockGroup() {
  try {
    await client.groupSettingChange(GROUP_ID, "announcement", true);
    await client.sendMessage(GROUP_ID, "🕯️ שבת שלום ומבורכת! הקבוצה נסגרת עד מוצ\"ש.");
    console.log("🔒 הקבוצה ננעלה");
  } catch (err) {
    console.error("שגיאה בנעילת קבוצה:", err);
  }
}

async function unlockGroup() {
  try {
    await client.groupSettingChange(GROUP_ID, "announcement", false);
    await client.sendMessage(GROUP_ID, "✨ שבוע טוב! הקבוצה פתוחה מחדש.");
    console.log("🔓 הקבוצה נפתחה");
  } catch (err) {
    console.error("שגיאה בפתיחת קבוצה:", err);
  }
}