import type { Policy } from '../privacy/policyShape';

export const en: Policy = {
  title: 'Privacy policy',
  updated: 'Last updated:',
  home: 'Back to Ostensibly',
  otherLanguage: 'Lire en français',
  intro:
    'This policy covers the Ostensibly mobile app and web app. Ostensibly shows no ads and sells no data.',
  sections: {
    who: {
      title: 'Who is responsible',
      blocks: [
        'Ostensibly is made by Ruslan Volkov, an individual in France, who decides what is collected and why. For any question or request: contact@ostensibly.app.',
      ],
    },
    collected: {
      title: 'What is collected',
      blocks: [
        'Your account:',
        [
          'your email address and your password, which is stored only in a scrambled form that can’t be read back',
          'your username, and your photo if you add one',
          'your settings: language, theme, density, time zone, notifications, digest time, and whether your activity is visible',
          'for each open session: its IP address, the kind of browser or device, and its dates',
        ],
        'What you record:',
        [
          'the titles you add, their status, the episodes you mark, your star ratings and the notes you write, and the dates of these actions',
          'your friends, your friend requests, the people you block, and the recommendations you send or receive, with their messages',
        ],
        'If you use these features:',
        [
          'notifications: an identifier for your phone, and whether it runs iOS or Android',
          'NAS: the addresses of your Radarr and Sonarr, the quality profile and folder you chose, and an identifier that links your NAS to your account. Their API keys stay on your phone. When a download finishes, your NAS sends its title, which is passed on as a notification and not stored',
        ],
        'If you try the web app as a guest, your list is kept under a random identifier, with no email or username.',
        'When the app breaks, an error report is sent: the error, where it happened in the code, the app version, the screen, and the latest screens and actions. Email addresses and quoted text are masked. It carries your account’s or guest identifier only if you accepted usage statistics.',
        'Searches on the web, and the pages of titles, are counted per IP address to prevent abuse. That count is deleted after about an hour.',
        'Your device also keeps what the app needs to work: your session, your settings, your answer about usage statistics and, on mobile, a copy of your lists and, if the age check let you in, only that fact. The web app uses no advertising or tracking cookies.',
      ],
    },
    visible: {
      title: 'What other people can see',
      blocks: [
        [
          'Any signed-in user can find you by your username, and sees your username and photo, except the people you block.',
          'When you block someone, they aren’t told. Until you unblock them, neither of you finds the other, sends the other a friend request or a recommendation, or sees the other’s activity.',
          'Your photo has a public address: anyone who has that address can open it.',
          'Your friends see your activity: your titles, their status, your progress and your ratings. They never see the notes you write or the titles you paused. You can turn this off in Profile, with “Visible activity”.',
        ],
      ],
    },
    why: {
      title: 'Why, and on what legal basis',
      blocks: [
        [
          'Your account and what you record: to provide the service you asked for (performance of a contract).',
          'Usage statistics, and crash reports from the phone’s own system: to improve the app, only with your consent.',
          'Error reports: to find and fix what is broken (legitimate interest).',
          'IP addresses in sessions and in the count of requests: to keep accounts safe and prevent abuse (legitimate interest).',
          'Feedback: to fix and improve the app (legitimate interest). Replying to you: your consent.',
          'Reports: to protect the people who use Ostensibly from abuse, and enforce its rules (legitimate interest).',
        ],
      ],
    },
    recipients: {
      title: 'Who receives it',
      blocks: [
        'Only the companies that make Ostensibly work receive data:',
        [
          'Supabase: accounts, everything you record, photos, Feedback and reports. The database is in Paris. Its technical logs, and the code that answers the apps, may run outside the European Union.',
          'PostHog: usage statistics and error reports, stored in the European Union. IP addresses are discarded. For each report, it receives only its reason.',
          'Vercel: hosts the web app, so it receives the IP address and browser of its visitors. It is in the United States.',
          'TMDB, the film and series database, in the United States: searches made in the mobile app go straight to it, with your IP address. Posters are loaded from it in both apps, so it receives your IP address there too. Web searches go through Ostensibly’s server, without your IP address.',
          'Expo, then Apple or Google: the identifier of your phone and the text of each notification. They are in the United States.',
          'Scaleway: your email address, to send the confirmation email, and the warning before an unused account is deleted.',
          'Cloudflare: stores the encrypted backups, in the European Union, and can’t read them. The company is in the United States.',
          'OVHcloud: hosts the mailbox of contact@ostensibly.app, so it receives what you write there.',
        ],
        'Some of these companies are outside the European Union, mostly in the United States. Vercel and Expo take part in the EU-US Data Privacy Framework. PostHog may also process data in the United States: it takes part in the same framework and relies on the European Commission’s standard contractual clauses, as Supabase does. TMDB, Apple and Google handle what they receive under their own policies.',
      ],
    },
    retention: {
      title: 'How long it is kept',
      blocks: [
        [
          'Your account and what you record: until you delete it. An account unused for 3 years is deleted, after a warning by email 30 days before. Opening the app and signing in keeps it.',
          'A guest’s list: until 30 days without activity.',
          'Usage statistics and error reports: 1 year, then PostHog deletes them in its next clean-up. The identifier they are attached to is kept until your account is deleted.',
          'Feedback: 12 months at most, and never longer than your account.',
          'Reports: 12 months at most, handled or not, and never longer than the account of the person who sent it or the one reported.',
          'Emails sent to the contact address: 12 months at most after the last message.',
          'The confirmation email and the warning before deletion: Scaleway deletes their content once they are sent, and its backups within 7 days. It keeps your email address, the subject and the delivery status for as long as Ostensibly uses its service.',
          'Backups: 30 days. Each night, accounts, what you record, Feedback and reports are copied, encrypted, in case the database is lost. Photos and sessions are not in them.',
        ],
      ],
    },
    'delete-account': {
      title: 'Deleting your Ostensibly account',
      blocks: [
        'In the Ostensibly mobile app: open Profile, then “Delete my account” at the bottom.',
        'On the web: sign in at ostensibly.app, open the menu that shows your username, then “Delete my account”.',
        'Otherwise: write to contact@ostensibly.app from your account’s email address and ask for its deletion. You don’t need to install the app again.',
        'Your account, lists, notes, friends, the people you block, recommendations, photo, Feedback, and the reports you sent or that are about you, are deleted immediately, and you can’t get them back. Encrypted backups still hold them, except the photo, for up to 30 days. Usage statistics and error reports attached to your account are deleted within 30 days.',
        'Scaleway’s records of the emails sent to you still hold your email address.',
      ],
    },
    'usage-statistics': {
      title: 'Usage statistics',
      blocks: [
        'They are off until you accept them, on each device. They say which features are used: screens opened, titles added or opened, ratings given, episodes marked, settings changed. They are attached to your account’s identifier, with the app version, the system and the kind of device. They never contain your email, what you search for or the notes you write.',
        'You can change your mind at any time: in Profile on mobile, and in the header menu, the sign-in page or the sign-up page on the web.',
        'When they are off, error reports are still sent, without your account’s identifier. Crash reports from the phone’s own system, which include its model, language, time zone and carrier, aren’t sent at all.',
        'Turning them off doesn’t erase those already sent: they go after 1 year, with your account, or if you ask.',
      ],
    },
    feedback: {
      title: 'Feedback',
      blocks: [
        'When you send Feedback, these are stored: your message, whether it is a problem or an idea, your account’s identifier, whether you accept a reply, and the app version, system, language and screen you came from. It is sent even if usage statistics are off, since you choose to send it.',
        'Only Ruslan Volkov reads it, and Supabase stores it. The problem or idea may be described in a public list of tasks, never quoted or attributed to you.',
        'A guest can leave an email address. It is optional, not checked, and used only to reply to that Feedback. It is deleted with it.',
        'If you get a reply by email, the conversation stays in the mailbox for 12 months at most after its last message. You can ask for your Feedback or a conversation to be deleted sooner.',
      ],
    },
    reports: {
      title: 'Reports',
      blocks: [
        'You can report another user from their profile. These are stored: who you are, who you report, the reason you pick, the explanation you write if you do, and the date. Their username and the messages of the recommendations they sent you are copied at that moment, as they can change afterwards.',
        'Only Ruslan Volkov reads reports, to decide whether to remove a photo, change a username or delete an account. The person you report isn’t told, and never sees the report.',
        'A report is kept 12 months at most, handled or not. It is deleted sooner with your account or theirs, or if you ask.',
      ],
    },
    rights: {
      title: 'Your rights',
      blocks: [
        'You can ask to see your data, correct it, delete it or receive a copy you can reuse. You can object to uses based on legitimate interest, ask for them to be limited, and withdraw your consent at any time.',
        'Write to contact@ostensibly.app. You will get an answer within one month.',
        'If the answer doesn’t suit you, you can complain to the CNIL, the French data protection authority: https://www.cnil.fr/en. You can also turn to the authority of the country you live in.',
      ],
    },
    age: {
      title: 'Minimum age',
      blocks: [
        'You must be at least 16 to use Ostensibly, or older if your country requires it. Ostensibly is not directed at children.',
        'Where the law asks for it, as in some US states, the mobile app asks your phone for your age range at launch, to check that you are 16 or older. The App Store or Google Play provides it: the app only gets an age range, never your date of birth. It stays on the phone: it isn’t sent to Ostensibly, to usage statistics or to error reports. The phone only remembers that you were let in.',
      ],
    },
    changes: {
      title: 'Changes to this policy',
      blocks: [
        'The date at the top changes with every update. You are told in the app when a change matters: new data, a new recipient or a new purpose.',
      ],
    },
    'legal-notice': {
      title: 'Legal notice',
      blocks: [
        'Publisher: Ruslan Volkov, an individual publishing on a non-professional basis. Contact: contact@ostensibly.app.',
        'Hosts:',
        [
          'Web app: Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, United States',
          'Data: Supabase Pte. Ltd., 65 Chulia Street #38-02/03, OCBC Centre, Singapore 049513',
        ],
      ],
    },
  },
};
