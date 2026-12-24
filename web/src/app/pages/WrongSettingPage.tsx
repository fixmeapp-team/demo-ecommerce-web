type WrongSettingPageProps = { problemText: string };

/** For developers: the app cannot start with these settings. */
export function WrongSettingPage({ problemText }: WrongSettingPageProps) {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <div role="alert">
        <h1 className="text-3xl font-semibold">The web app is not set up</h1>
        <p className="mt-2">
          <code>{problemText}</code>
        </p>
        <p className="mt-2">
          Set it in <code>dev-docker/.env</code>, then run <code>./dev up web</code>.
        </p>
      </div>
    </main>
  );
}
