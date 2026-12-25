type Properties = Record<string, unknown>;

interface EventWithAddresses {
  properties?: Properties;
  $set?: Properties;
  $set_once?: Properties;
}

const isAddressKey = (key: string) => /(url|referrer)$/i.test(key);

const withoutQuery = (value: unknown) =>
  typeof value === 'string' ? value.split(/[?#]/, 1)[0] : value;

function scrub<P extends Properties | undefined>(properties: P): P {
  if (!properties) return properties;
  return Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [
      key,
      isAddressKey(key) ? withoutQuery(value) : value,
    ]),
  ) as P;
}

export function withoutAddressQueries<E extends EventWithAddresses>(event: E): E {
  return {
    ...event,
    properties: scrub(event.properties),
    ...(event.$set ? { $set: scrub(event.$set) } : {}),
    ...(event.$set_once ? { $set_once: scrub(event.$set_once) } : {}),
  };
}
