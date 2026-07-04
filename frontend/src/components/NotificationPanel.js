function NotificationPanel({ notifications, onMarkRead, loading }) {
  return (
    <section className="panel notification-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Background jobs</p>
          <h2>Notifications</h2>
        </div>
      </div>

      {loading ? <p className="muted">Loading notifications...</p> : null}

      {!loading && !notifications.length ? <p className="muted">No notifications yet.</p> : null}

      <div className="notification-list">
        {notifications.map((notification) => (
          <article key={notification.id} className={`notification-card ${notification.is_read ? "read" : "unread"}`}>
            <div className="helper-row">
              <strong>{notification.title}</strong>
              <span className="muted">{notification.type}</span>
            </div>
            <p>{notification.message}</p>
            <div className="helper-row">
              <span className="muted">{notification.task_title}</span>
              {!notification.is_read ? (
                <button className="ghost-btn" onClick={() => onMarkRead(notification.id)}>
                  Mark read
                </button>
              ) : (
                <span className="muted">Read</span>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default NotificationPanel;
