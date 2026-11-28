using System;
using System.Windows.Forms;

namespace STM8Burn;

public static class Extension
{
	public static void CrossThreadDo(this Control ctl, Action action)
	{
		if (ctl.InvokeRequired)
		{
			ctl.Invoke((Delegate)new Action<Control, Action>(CrossThreadDo), new object[2] { ctl, action });
		}
		else
		{
			action?.Invoke();
		}
	}
}
