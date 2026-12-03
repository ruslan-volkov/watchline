import { floatingTabBarBackground } from './layout';

describe('floatingTabBarBackground', () => {
  it('fills the floating tab bar and clips its blur to the rounded corners', () => {
    expect(floatingTabBarBackground).toEqual({
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      overflow: 'hidden',
    });
  });
});
