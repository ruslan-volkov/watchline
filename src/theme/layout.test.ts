import { floatingTabBarClip } from './layout';

describe('floatingTabBarClip', () => {
  it('fills the floating tab bar and clips its blur to the rounded corners', () => {
    expect(floatingTabBarClip).toEqual({
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      overflow: 'hidden',
    });
  });
});
