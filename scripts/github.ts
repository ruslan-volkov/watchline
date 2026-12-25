const { GITHUB_REPOSITORY: repo, GH_TOKEN: token } = process.env;

export async function github<T>(path: string): Promise<T> {
  const response = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!response.ok)
    throw new Error(`GitHub API ${path}: ${response.status} ${await response.text()}`);
  return (await response.json()) as T;
}
