import { MessageCircle, Phone } from "lucide-react";

import { Card, CardTitle } from "@/components/ui/Card";
import { Page } from "@/components/ui/Page";

const CONTACT_PHONE = "0543919491";
const CONTACT_PHONE_E164 = "+972543919491";

interface GuideStep {
  title: string;
  body: string;
}

const STEPS: readonly GuideStep[] = [
  {
    title: "ניהול אנשים",
    body: 'במסך "אנשים" מוסיפים חברי מועצה: שם, וטלפון אם יש. שינוי שם לא פוגע בהיסטוריה, ומחיקה תמיד מבקשת אישור וניתנת לשחזור. אפשר לשנות את הסדר בגרירה, גם במגע בטלפון.',
  },
  {
    title: "תפקידים",
    body: 'לכל אדם אפשר לתת כמה תפקידים מתוך שבעה: יו"ר, סיו"ר, מזכ"ל, יו"ר נו"ק, יו"ר אתיקה, יו"ר דוברות ומבקר. מי שאין לו תפקיד מופיע כ"נציג". בכל הרשימות בעלי התפקידים הבכירים מופיעים ראשונים, ובתוך אותה דרגה לפי הסדר שקבעת.',
  },
  {
    title: "קבוצות",
    body: 'חמש קבוצות קבועות שאי אפשר למחוק: מליאה, מזכירות, אתיקה משפטית, נו"ק ודוברות. המליאה כוללת את כולם אוטומטית, והמזכירות כוללת אוטומטית כל מי שיש לו תפקיד. אפשר להוסיף קבוצות משלך ולסדר את כולן בגרירה.',
  },
  {
    title: "אישורי הגעה",
    body: 'פותחים ישיבה לקבוצה ומסמנים כל אדם בלחיצה אחת: מגיע/ה, מאחר/ת, יוצא/ת מוקדם, לא מגיע/ה או אי מענה. איחור דורש דקות, יציאה מוקדמת דורשת שעה, ובשניהם צריך לבחור מוצדק או לא. אי אפשר לשמור ישיבה כשחסרים פרטי חובה — האפליקציה תראה לך בדיוק למי חסר מה.',
  },
  {
    title: "שמירה ודוח",
    body: '"שמור" שומר תמונת מצב להיסטוריה עם שם ותאריך, ורק אחרי שהשמירה הצליחה הרשימה מתאפסת. "דוח" מייצר טקסט מסודר לפי סטטוס, להעתקה או לשליחה בוואטסאפ, עם שורת "מגיעים X מתוך Y" שאפשר לכבות. "מגיעים" כולל גם מאחרים וגם יוצאים מוקדם.',
  },
  {
    title: "ייבוא אקסל",
    body: "אפשר להעלות קובץ אקסל קיים: בגרירה במחשב או בבחירת קובץ בטלפון. לפני שנשמר משהו מוצגת תצוגה מקדימה עם הקבוצות, הישיבות, האנשים, ערכים לא מזוהים ושמות דומים. ייבוא חוזר של אותו קובץ לא יוצר כפילויות, ואפשר לבטל ייבוא שלם.",
  },
  {
    title: "רשימות מעקב",
    body: 'רשימות כמו "קיבלו הודעה" או "ענו לסקר": בוחרים קבוצה, מסמנים וי לכל אדם, ורואים מונה "X מתוך Y". בלחיצה אחת אפשר להעתיק את רשימת מי שעוד לא סומן.',
  },
  {
    title: "סעיפי תקנון",
    body: 'בהגדרות מגדירים סעיפים: שם, תיאור, סוג (למשל חיסורים לא מוצדקים ברצף), סף כמות וטווח — X מפגשים אחרונים או X חודשים. אפשר גם לקבוע סף איחור בדקות, שממנו ומעלה איחור נחשב חיסור. ליד שם של מי שחרג יופיע סימן אזהרה, ובלחיצה רואים את הפירוט ואפשר לסמן "טופל".',
  },
  {
    title: "שיתוף",
    body: "אפשר ליצור קישור לרשימת הגעה: לקבוצה אחת או להכל, עם תוקף, עם בחירה מה הקישור מראה (הכל, מגיעים או לא מגיעים), ובהרשאת צפייה או עריכה. אפשר גם לשתף את כל הרשימות עם משתמש אחר, ולנהל את השיתופים במסך ההגדרות.",
  },
];

export function GuidePage() {
  return (
    <Page title="מדריך שימוש" description="כל מה שצריך כדי להתחיל">
      <ol className="flex flex-col gap-3">
        {STEPS.map((step, index) => (
          <li key={step.title}>
            <Card className="flex gap-3.5">
              <span
                className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent"
                aria-hidden
              >
                <bdi dir="ltr">{index + 1}</bdi>
              </span>
              <div className="min-w-0">
                <CardTitle className="mb-1">{step.title}</CardTitle>
                <p className="text-sm leading-relaxed text-content-2">{step.body}</p>
              </div>
            </Card>
          </li>
        ))}
      </ol>

      <Card className="flex flex-col gap-3">
        <CardTitle>יצירת קשר</CardTitle>
        <p className="text-sm text-content-2">
          לשאלות, תקלות ובקשות:{" "}
          <bdi dir="ltr" className="font-medium tabular-nums">
            {CONTACT_PHONE}
          </bdi>
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`tel:${CONTACT_PHONE_E164}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover"
          >
            <Phone size={17} aria-hidden />
            שיחה
          </a>
          <a
            href={`https://wa.me/${CONTACT_PHONE_E164.replace("+", "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface-2 px-4 text-sm font-medium transition-colors duration-150 hover:bg-surface-3"
          >
            <MessageCircle size={17} aria-hidden />
            WhatsApp
          </a>
        </div>
      </Card>
    </Page>
  );
}
