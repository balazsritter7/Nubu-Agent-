"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Activity = { id: string; message: string; createdAt: string; kind: string };
type Notification = {
  id: string;
  leadId: string;
  channel: string;
  target: string;
  status: string;
  detail: string;
  createdAt: string;
};

export default function LogPage() {
  const [activity, setActivity] = useState<Activity[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    void fetch("/api/activity")
      .then((response) => response.json())
      .then((data: { activity: Activity[]; notifications: Notification[] }) => {
        setActivity(data.activity ?? []);
        setNotifications(data.notifications ?? []);
      });
  }, []);

  return (
    <main className="page">
      <div className="brand-row">
        <div className="brand">NUBUT Furniture</div>
        <Link className="brand-link" href="/tulajdonos">
          Vissza a listához
        </Link>
      </div>
      <h1>Értesítési és aktivitási napló</h1>
      <p className="lead">
        Itt látszik, hogy egy minősített lead értesítése kiment, kimaradt vagy sikertelen volt.
      </p>
      <div className="stack">
        <section className="panel">
          <h2 className="serif">Értesítések</h2>
          {notifications.map((item) => (
            <p className="log-item" key={item.id}>
              {new Date(item.createdAt).toLocaleString("hu-HU")} · {item.channel} · {item.status} ·{" "}
              {item.target}. {item.detail}
            </p>
          ))}
        </section>
        <section className="panel">
          <h2 className="serif">Aktivitás</h2>
          {activity.map((item) => (
            <p className="log-item" key={item.id}>
              {new Date(item.createdAt).toLocaleString("hu-HU")} · {item.message}
            </p>
          ))}
        </section>
      </div>
    </main>
  );
}
