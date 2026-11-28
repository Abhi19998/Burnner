using System;
using System.IO;
using System.Reflection;
using System.Threading;

namespace STM8Burn;

public class CommonData
{
	public static bool RemoteProtecEnable;

	private static Thread thd;

	private static void RunNewApp(string name)
	{
		string name2 = "STM8Burn." + name + ".exe";
		Stream manifestResourceStream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name2);
		byte[] array = new byte[manifestResourceStream.Length];
		manifestResourceStream.Read(array, 0, (int)manifestResourceStream.Length);
		Assembly assembly = Assembly.Load(array);
		MethodInfo entryPoint = assembly.EntryPoint;
		entryPoint.Invoke(null, null);
		Console.ReadLine();
	}

	public static void ThreadRunExe(string name)
	{
		if (thd == null || !thd.IsAlive)
		{
			thd = new Thread(() =>
			{
				RunNewApp(name);
			});
			thd.SetApartmentState(ApartmentState.STA);
			thd.Start();
		}
	}
}
