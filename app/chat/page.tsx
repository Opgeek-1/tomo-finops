import ChatBox from "@/components/ChatBox";
import BackButton from "@/components/ui/BackButton";
import AppShell from "@/components/AppShell";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";

export default async function ChatPage() {
  const t = getMessages(await getLocale());
  return (
    <AppShell current="/chat">
      <div className="pageContainer">
        <h1>{t.chat.title}</h1>
        <div className="cardContainer">
          <div className="innerContainer">
            <p>
              <BackButton href="/app" label={t.chat.back} />
            </p>
            <ChatBox copy={t.chatBox} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
