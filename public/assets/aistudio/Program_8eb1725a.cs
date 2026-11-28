using System;
using System.Windows.Forms;

namespace STM8Burn;

internal static class Program
{
	[STAThread]
	private static void Main()
	{
		Application.EnableVisualStyles();
		Application.SetCompatibleTextRenderingDefault(false);
		Environment.CurrentDirectory = AppDomain.CurrentDomain.BaseDirectory + "\\Exe";
		Application.Run((Form)(object)new MainForm());
	}
}
