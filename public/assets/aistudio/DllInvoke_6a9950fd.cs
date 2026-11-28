using System;
using System.Runtime.InteropServices;

namespace STM8Burn;

public class DllInvoke
{
	private IntPtr hLib;

	[DllImport("kernel32.dll", EntryPoint = "LoadLibraryA")]
	private static extern IntPtr LoadLibrary(string lpLibFileName);

	[DllImport("kernel32.dll")]
	private static extern IntPtr GetProcAddress(IntPtr lib, string funcName);

	[DllImport("kernel32.dll")]
	private static extern bool FreeLibrary(IntPtr lib);

	public DllInvoke(string DLLPath)
	{
		hLib = LoadLibrary(DLLPath);
	}

	~DllInvoke()
	{
		FreeLibrary(hLib);
	}

	public Delegate Invoke(string APIName, Type t)
	{
		IntPtr procAddress = GetProcAddress(hLib, APIName);
		return Marshal.GetDelegateForFunctionPointer(procAddress, t);
	}
}
